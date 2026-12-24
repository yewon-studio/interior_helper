'use server';
import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { getAccessContext, requireProjectAccess } from '@/features/core';
import { DERIVED_FILE_KINDS, FILE_KINDS, type DerivedFileKind } from '@/shared/contracts/domain';
import { fail, mapDbError, ok, type ActionResult } from '@/shared/contracts/errors';
import type {
  FinalizedFile,
  UploadIntent,
  UploadIntentInput,
} from '@/shared/contracts/integration';
import { logger, newRef } from '@/shared/lib/logger';
import { createAdminSupabase } from '@/shared/lib/supabase/admin';
import { createServerSupabase } from '@/shared/lib/supabase/server';
import { checkNameAndSize, extOf, storagePath } from '@/features/files/lib/rules';
import type { ImageVariant } from '@/features/files/server/image-variants';
import { inspectAndNormalize } from '@/features/files/server/process';

const BUCKET = 'project-files' as const;
const LOGO_ROLES: readonly string[] = ['owner', 'manager'];
const FINALIZE_CLAIM_STALE_MS = 5 * 60_000;

const uploadIntentSchema = z.object({
  kind: z.enum(FILE_KINDS).exclude(DERIVED_FILE_KINDS),
  projectId: z.uuid().nullable(),
  companyId: z.uuid(),
  fileName: z.string().trim().min(1).max(255),
  sizeBytes: z.number().int().positive(),
  mime: z.string().max(255),
});

export async function createUploadIntent(
  input: UploadIntentInput,
): Promise<ActionResult<UploadIntent>> {
  const parsed = uploadIntentSchema.safeParse(input);
  if (!parsed.success) {
    return fail('VALIDATION_FAILED', { fieldErrors: z.flattenError(parsed.error).fieldErrors });
  }
  const { kind, projectId, companyId, fileName, sizeBytes, mime } = parsed.data;

  const ctx = await getAccessContext();
  if (kind === 'company_logo') {
    if (projectId !== null) return fail('VALIDATION_FAILED');
    const m = ctx.memberships.find((x) => x.companyId === companyId);
    if (!m || !LOGO_ROLES.includes(m.role)) return fail('FORBIDDEN');
  } else {
    if (!projectId) return fail('VALIDATION_FAILED');
    const access = await requireProjectAccess(
      projectId,
      kind === 'photo_original' ? ['editor', 'field'] : ['editor'],
    );
    if (access.companyId !== companyId) return fail('FORBIDDEN');
  }

  const rejected = checkNameAndSize(kind, fileName, sizeBytes);
  if (rejected === 'type') return fail('FILE_TYPE_REJECTED');
  if (rejected === 'size') return fail('FILE_TOO_LARGE');

  const fileId = randomUUID();
  const path = storagePath(companyId, projectId, kind, fileId, extOf(fileName));
  const supabase = await createServerSupabase();
  const { error } = await supabase.from('files').insert({
    id: fileId,
    company_id: companyId,
    project_id: projectId,
    kind,
    bucket: BUCKET,
    path,
    original_name: fileName,
    mime: mime || 'application/octet-stream',
    size_bytes: sizeBytes,
    uploaded_by: ctx.userId,
    status: 'pending',
  });
  if (error) {
    const ref = newRef();
    logger.warn('file.intent.insert_failed', {
      ref,
      dbCode: error.code,
      projectId: projectId ?? undefined,
      userId: ctx.userId,
    });
    return fail(mapDbError(error), { ref });
  }

  const admin = createAdminSupabase();
  const { data, error: signError } = await admin.storage.from(BUCKET).createSignedUploadUrl(path);
  if (signError || !data) {
    const ref = newRef();
    logger.error('file.intent.sign_failed', { ref, objectId: fileId, userId: ctx.userId });
    return fail('INTERNAL', { ref });
  }
  return ok({ fileId, bucket: BUCKET, path, token: data.token });
}

const fileIdSchema = z.uuid();

type Admin = ReturnType<typeof createAdminSupabase>;
interface FileRow {
  id: string;
  company_id: string;
  project_id: string | null;
  kind: (typeof FILE_KINDS)[number];
  bucket: string;
  path: string;
  original_name: string;
  status: 'pending' | 'ready' | 'rejected';
  reject_reason: string | null;
  width: number | null;
  height: number | null;
  uploaded_by: string;
}
const ROW_COLUMNS =
  'id, company_id, project_id, kind, bucket, path, original_name, status, reject_reason, width, height, uploaded_by';

export async function finalizeUpload(fileId: string): Promise<ActionResult<FinalizedFile>> {
  if (!fileIdSchema.safeParse(fileId).success) return fail('VALIDATION_FAILED');
  const started = Date.now();
  const ctx = await getAccessContext();

  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase
    .from('files')
    .select(ROW_COLUMNS)
    .eq('id', fileId)
    .maybeSingle();
  if (error) {
    const ref = newRef();
    logger.warn('file.finalize.select_failed', { ref, dbCode: error.code, objectId: fileId });
    return fail(mapDbError(error), { ref });
  }
  if (
    !row ||
    row.uploaded_by !== ctx.userId ||
    (DERIVED_FILE_KINDS as readonly string[]).includes(row.kind)
  )
    return fail('NOT_FOUND');

  const admin = createAdminSupabase();

  if (row.status !== 'pending') return storedResult(admin, row as FileRow);

  const claimedAt = new Date().toISOString();
  const staleBefore = new Date(Date.now() - FINALIZE_CLAIM_STALE_MS).toISOString();
  const { data: claimed, error: claimError } = await admin
    .from('files')
    .update({ finalized_at: claimedAt })
    .eq('id', row.id)
    .eq('status', 'pending')
    .or(`finalized_at.is.null,finalized_at.lt."${staleBefore}"`)
    .select('id');
  if (claimError) {
    const ref = newRef();
    logger.error('file.finalize.claim_failed', { ref, objectId: row.id, dbCode: claimError.code });
    return fail('INTERNAL', { ref });
  }
  if (!claimed?.length) return currentResult(admin, row.id);

  let finished = false;
  try {
    const res = await processClaimed(admin, row as FileRow, claimedAt, started);
    finished = res.ok;
    return res;
  } catch (e) {
    const ref = newRef();
    logger.error('file.finalize.unexpected', {
      ref,
      objectId: row.id,
      code: e instanceof Error ? e.name : 'unknown',
    });
    return fail('INTERNAL', { ref });
  } finally {
    if (!finished) await releaseClaim(admin, row.id, claimedAt);
  }
}

async function processClaimed(
  admin: Admin,
  row: FileRow,
  claimedAt: string,
  started: number,
): Promise<ActionResult<FinalizedFile>> {
  const { data: blob, error: dlError } = await admin.storage.from(row.bucket).download(row.path);
  if (dlError || !blob) {
    return fail('FILE_NOT_READY');
  }
  const original = Buffer.from(await blob.arrayBuffer());
  const result = await inspectAndNormalize(row.kind, row.original_name, original);

  if (result.status === 'rejected') {
    const { data: done, error: rejectError } = await admin
      .from('files')
      .update({
        status: 'rejected',
        reject_reason: result.reason,
        finalized_at: new Date().toISOString(),
      })
      .eq('id', row.id)
      .eq('status', 'pending')
      .eq('finalized_at', claimedAt)
      .select('id');
    if (rejectError) {
      const ref = newRef();
      logger.error('file.finalize.reject_failed', {
        ref,
        objectId: row.id,
        dbCode: rejectError.code,
      });
      return fail('INTERNAL', { ref });
    }
    if (!done?.length) return currentResult(admin, row.id);
    logger.info('file.finalize.rejected', {
      objectId: row.id,
      code: result.reason,
      durationMs: Date.now() - started,
    });
    return ok({ fileId: row.id, status: 'rejected', rejectReason: result.reason });
  }

  if (result.reencoded) {
    const { error: upError } = await admin.storage
      .from(row.bucket)
      .upload(row.path, result.bytes, { contentType: result.mime, upsert: true });
    if (upError) {
      const ref = newRef();
      logger.error('file.finalize.overwrite_failed', { ref, objectId: row.id });
      return fail('INTERNAL', { ref });
    }
  }

  let thumbFileId: string | undefined;
  if (row.kind === 'photo_original' && result.thumb) {
    const existing = await findThumb(admin, row.id);
    if (existing.error) {
      const ref = newRef();
      logger.error('file.finalize.thumb_lookup_failed', { ref, objectId: row.id });
      return fail('INTERNAL', { ref });
    }
    if (existing.id) {
      thumbFileId = existing.id;
    } else {
      const newId = randomUUID();
      const thumbPath = storagePath(row.company_id, row.project_id, 'photo_thumb', newId, '.webp');
      const { error: thumbUpError } = await admin.storage
        .from(row.bucket)
        .upload(thumbPath, result.thumb.bytes, { contentType: 'image/webp', upsert: false });
      if (thumbUpError) {
        const ref = newRef();
        logger.error('file.finalize.thumb_upload_failed', { ref, objectId: row.id });
        return fail('INTERNAL', { ref });
      }
      const { error: thumbRowError } = await admin.from('files').insert({
        id: newId,
        company_id: row.company_id,
        project_id: row.project_id,
        kind: 'photo_thumb',
        bucket: row.bucket,
        path: thumbPath,
        original_name: row.original_name.replace(/\.[^.]+$/, '') + '.webp',
        mime: 'image/webp',
        size_bytes: result.thumb.bytes.length,
        sha256: sha256(result.thumb.bytes),
        status: 'ready',
        width: result.thumb.width,
        height: result.thumb.height,
        derived_from: row.id,
        uploaded_by: row.uploaded_by,
        finalized_at: new Date().toISOString(),
      });
      if (thumbRowError) {
        await admin.storage.from(row.bucket).remove([thumbPath]);
        const ref = newRef();
        logger.error('file.finalize.thumb_failed', {
          ref,
          objectId: row.id,
          dbCode: thumbRowError.code,
        });
        return fail('INTERNAL', { ref });
      }
      thumbFileId = newId;
    }
  }

  await Promise.all([
    row.kind !== 'photo_original' && result.thumb
      ? saveVariant(admin, row, 'image_thumb', result.thumb)
      : null,
    result.view ? saveVariant(admin, row, 'image_view', result.view) : null,
  ]);

  const { data: ready, error: readyError } = await admin
    .from('files')
    .update({
      status: 'ready',
      mime: result.mime,
      size_bytes: result.bytes.length,
      sha256: sha256(result.bytes),
      width: result.width ?? null,
      height: result.height ?? null,
      finalized_at: new Date().toISOString(),
    })
    .eq('id', row.id)
    .eq('status', 'pending')
    .eq('finalized_at', claimedAt)
    .select('id');
  if (readyError) {
    const ref = newRef();
    logger.error('file.finalize.ready_failed', { ref, objectId: row.id, dbCode: readyError.code });
    return fail('INTERNAL', { ref });
  }
  if (!ready?.length) return currentResult(admin, row.id);
  logger.info('file.finalize.ready', { objectId: row.id, durationMs: Date.now() - started });
  return ok({
    fileId: row.id,
    status: 'ready',
    width: result.width,
    height: result.height,
    thumbFileId,
    capturedOn: result.capturedOn,
  });
}

async function saveVariant(
  admin: Admin,
  row: FileRow,
  kind: Exclude<DerivedFileKind, 'photo_thumb'>,
  variant: ImageVariant,
): Promise<void> {
  const id = randomUUID();
  const path = storagePath(row.company_id, row.project_id, kind, id, '.webp');
  const warn = (step: string, dbCode?: string) =>
    logger.warn('file.variant.save_failed', { objectId: row.id, action: step, dbCode });
  try {
    const { data: existing, error: findError } = await admin
      .from('files')
      .select('id')
      .eq('derived_from', row.id)
      .eq('kind', kind)
      .limit(1);
    if (findError) return warn('find', findError.code);
    if (existing?.length) return;
    const { error: upError } = await admin.storage
      .from(row.bucket)
      .upload(path, variant.bytes, { contentType: 'image/webp', upsert: false });
    if (upError) return warn('upload');
    const { error } = await admin.from('files').insert({
      id,
      company_id: row.company_id,
      project_id: row.project_id,
      kind,
      bucket: row.bucket,
      path,
      original_name: row.original_name.replace(/\.[^.]+$/, '') + '.webp',
      mime: 'image/webp',
      size_bytes: variant.bytes.length,
      sha256: sha256(variant.bytes),
      status: 'ready',
      width: variant.width,
      height: variant.height,
      derived_from: row.id,
      uploaded_by: row.uploaded_by,
      finalized_at: new Date().toISOString(),
    });
    if (error) {
      await admin.storage.from(row.bucket).remove([path]);
      warn('insert', error.code);
    }
  } catch (e) {
    warn(e instanceof Error ? e.name : 'unknown');
  }
}

async function findThumb(admin: Admin, fileId: string): Promise<{ id?: string; error?: true }> {
  const { data, error } = await admin
    .from('files')
    .select('id')
    .eq('derived_from', fileId)
    .eq('kind', 'photo_thumb')
    .order('created_at', { ascending: true })
    .limit(1);
  if (error) return { error: true };
  return { id: data?.[0]?.id };
}

async function storedResult(admin: Admin, row: FileRow): Promise<ActionResult<FinalizedFile>> {
  const thumb = row.kind === 'photo_original' ? await findThumb(admin, row.id) : {};
  return ok({
    fileId: row.id,
    status: row.status === 'rejected' ? 'rejected' : 'ready',
    rejectReason: (row.reject_reason ?? undefined) as FinalizedFile['rejectReason'],
    width: row.width ?? undefined,
    height: row.height ?? undefined,
    thumbFileId: thumb.id,
  });
}

async function currentResult(admin: Admin, fileId: string): Promise<ActionResult<FinalizedFile>> {
  const { data, error } = await admin
    .from('files')
    .select(ROW_COLUMNS)
    .eq('id', fileId)
    .maybeSingle();
  if (error || !data) {
    const ref = newRef();
    logger.warn('file.finalize.reread_failed', { ref, objectId: fileId, dbCode: error?.code });
    return fail('INTERNAL', { ref });
  }
  if (data.status === 'pending') return fail('FILE_NOT_READY');
  return storedResult(admin, data as FileRow);
}

async function releaseClaim(admin: Admin, fileId: string, claimedAt: string) {
  const { error } = await admin
    .from('files')
    .update({ finalized_at: null })
    .eq('id', fileId)
    .eq('status', 'pending')
    .eq('finalized_at', claimedAt);
  if (error) {
    logger.warn('file.finalize.release_failed', {
      ref: newRef(),
      objectId: fileId,
      dbCode: error.code,
    });
  }
}

function sha256(buf: Uint8Array): string {
  return createHash('sha256').update(buf).digest('hex');
}
