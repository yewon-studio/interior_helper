'use server';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { getAccessContext, requireProjectAccess } from '@/features/core';
import { DERIVED_FILE_KINDS, FILE_KINDS } from '@/shared/contracts/domain';
import { fail, mapDbError, ok, type ActionResult } from '@/shared/contracts/errors';
import type { UploadIntent, UploadIntentInput } from '@/shared/contracts/integration';
import { logger, newRef } from '@/shared/lib/logger';
import { createAdminSupabase } from '@/shared/lib/supabase/admin';
import { createServerSupabase } from '@/shared/lib/supabase/server';
import { checkNameAndSize, extOf, storagePath } from '@/features/files/lib/rules';

const BUCKET = 'project-files' as const;
const LOGO_ROLES: readonly string[] = ['owner', 'manager'];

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
