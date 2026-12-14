import 'server-only';
import { randomUUID } from 'node:crypto';
import { fail, ok, type ActionResult } from '@/shared/contracts/errors';
import { logger, newRef } from '@/shared/lib/logger';
import { dbFail } from '@/shared/lib/action';
import { createAdminSupabase } from '@/shared/lib/supabase/admin';
import { createServerSupabase } from '@/shared/lib/supabase/server';
import {
  buildPublicVariants,
  publicLogoPath,
  publicPaths,
  type PublicVariant,
} from './public-variants';

export const PUBLIC_BUCKET = 'portfolio-public' as const;
export const PUBLIC_SOURCE_KINDS = ['photo_original', 'design_preview', 'material_image'] as const;
const CACHE_ONE_YEAR = '31536000';

type Admin = ReturnType<typeof createAdminSupabase>;

export interface PublicCopyInput {
  companyId: string;
  workId: string;
  sourceFileId: string;
  space: string | null;
  spaceLabel: string;
  role: 'gallery' | 'before' | 'after';
  caption: string;
}

export interface PublicCopyResult {
  imageId: string;
  path: string;
  thumbPath: string;
  width: number;
  height: number;
}

async function upload(admin: Admin, path: string, v: PublicVariant) {
  return admin.storage.from(PUBLIC_BUCKET).upload(path, v.bytes, {
    contentType: 'image/webp',
    cacheControl: CACHE_ONE_YEAR,
    upsert: false,
  });
}

export async function readPublicObject(path: string): Promise<Buffer | null> {
  const { data, error } = await createAdminSupabase().storage.from(PUBLIC_BUCKET).download(path);
  if (error || !data) return null;
  return Buffer.from(await data.arrayBuffer());
}

export async function removePublicObjects(paths: string[]): Promise<void> {
  if (!paths.length) return;
  const { error } = await createAdminSupabase().storage.from(PUBLIC_BUCKET).remove(paths);
  if (error) logger.error('portfolio.public.remove_failed', { ref: newRef() });
}

export async function uploadCustomLogo(
  companyId: string,
  v: PublicVariant,
): Promise<string | null> {
  const logoPath = publicLogoPath(companyId, randomUUID());
  const up = await upload(createAdminSupabase(), logoPath, v);
  if (up.error) {
    logger.error('portfolio.custom_logo.upload_failed', { ref: newRef(), companyId });
    return null;
  }
  return logoPath;
}

async function readOriginal(admin: Admin, bucket: string, path: string): Promise<Buffer | null> {
  const { data, error } = await admin.storage.from(bucket).download(path);
  if (error || !data) return null;
  return Buffer.from(await data.arrayBuffer());
}

export async function createPublicCopy(
  input: PublicCopyInput,
): Promise<ActionResult<PublicCopyResult>> {
  const supabase = await createServerSupabase();

  const { data: file, error: fileError } = await supabase
    .from('files')
    .select('id, company_id, kind, bucket, path, status')
    .eq('id', input.sourceFileId)
    .maybeSingle();
  if (fileError) return dbFail('portfolio.copy.file_select_failed', fileError);
  if (!file || file.company_id !== input.companyId) return fail('NOT_FOUND');
  if (file.status !== 'ready') return fail('FILE_NOT_READY');
  if (!(PUBLIC_SOURCE_KINDS as readonly string[]).includes(file.kind)) {
    return fail('FILE_TYPE_REJECTED');
  }

  const { data: work, error: workError } = await supabase
    .from('portfolio_works')
    .select('id')
    .eq('id', input.workId)
    .eq('company_id', input.companyId)
    .is('archived_at', null)
    .maybeSingle();
  if (workError) return dbFail('portfolio.copy.work_select_failed', workError);
  if (!work) return fail('NOT_FOUND');

  const admin = createAdminSupabase();
  const original = await readOriginal(admin, file.bucket, file.path);
  if (!original) {
    const ref = newRef();
    logger.error('portfolio.copy.download_failed', { ref, objectId: file.id });
    return fail('INTERNAL', { ref });
  }
  const variants = await buildPublicVariants(original);
  if (variants.status === 'rejected') return fail('FILE_CORRUPT');

  const imageId = randomUUID();
  const { path, thumbPath } = publicPaths(input.companyId, input.workId, imageId);
  const up1 = await upload(admin, path, variants.display);
  if (up1.error) {
    const ref = newRef();
    logger.error('portfolio.copy.upload_failed', { ref, objectId: imageId });
    return fail('INTERNAL', { ref });
  }
  const up2 = await upload(admin, thumbPath, variants.thumb);
  if (up2.error) {
    await removePublicObjects([path]);
    const ref = newRef();
    logger.error('portfolio.copy.upload_failed', { ref, objectId: imageId });
    return fail('INTERNAL', { ref });
  }

  const { error: insertError } = await supabase.from('portfolio_images').insert({
    id: imageId,
    company_id: input.companyId,
    work_id: input.workId,
    source_file_id: file.id,
    path,
    thumb_path: thumbPath,
    width: variants.display.width,
    height: variants.display.height,
    thumb_width: variants.thumb.width,
    thumb_height: variants.thumb.height,
    space: input.space as never,
    space_label: input.spaceLabel,
    caption: input.caption,
    role: input.role,
  });
  if (insertError) {
    await removePublicObjects([path, thumbPath]);
    return dbFail('portfolio.copy.insert_failed', insertError, { objectId: imageId });
  }

  return ok({
    imageId,
    path,
    thumbPath,
    width: variants.display.width,
    height: variants.display.height,
  });
}

export async function createPublicLogoCopy(
  companyId: string,
): Promise<ActionResult<{ logoPath: string | null }>> {
  const supabase = await createServerSupabase();
  const { data: company } = await supabase
    .from('companies')
    .select('logo_file_id')
    .eq('id', companyId)
    .maybeSingle();
  if (!company?.logo_file_id) return ok({ logoPath: null });

  const { data: file } = await supabase
    .from('files')
    .select('id, bucket, path, status, kind')
    .eq('id', company.logo_file_id)
    .maybeSingle();
  if (!file || file.status !== 'ready' || file.kind !== 'company_logo')
    return ok({ logoPath: null });

  const admin = createAdminSupabase();
  const original = await readOriginal(admin, file.bucket, file.path);
  if (!original) return fail('INTERNAL', { ref: newRef() });
  const v = await buildPublicVariants(original);
  if (v.status === 'rejected') return fail('FILE_CORRUPT');

  const logoPath = publicLogoPath(companyId, randomUUID());
  const up = await upload(admin, logoPath, v.thumb);
  if (up.error) {
    const ref = newRef();
    logger.error('portfolio.logo.upload_failed', { ref, companyId });
    return fail('INTERNAL', { ref });
  }
  return ok({ logoPath });
}

export async function uploadDirectVariants(
  companyId: string,
  folder: string,
  bytes: Buffer,
): Promise<
  ActionResult<{
    imageId: string;
    path: string;
    thumbPath: string;
    width: number;
    height: number;
    thumbWidth: number;
    thumbHeight: number;
  }>
> {
  const variants = await buildPublicVariants(bytes);
  if (variants.status === 'rejected')
    return fail(variants.reason === 'pixels' ? 'FILE_TOO_LARGE' : 'FILE_CORRUPT');
  const admin = createAdminSupabase();
  const imageId = randomUUID();
  const { path, thumbPath } = publicPaths(companyId, folder, imageId);
  const up1 = await upload(admin, path, variants.display);
  if (up1.error) {
    const ref = newRef();
    logger.error('portfolio.direct.upload_failed', { ref, objectId: imageId });
    return fail('INTERNAL', { ref });
  }
  const up2 = await upload(admin, thumbPath, variants.thumb);
  if (up2.error) {
    await removePublicObjects([path]);
    const ref = newRef();
    logger.error('portfolio.direct.upload_failed', { ref, objectId: imageId });
    return fail('INTERNAL', { ref });
  }
  return ok({
    imageId,
    path,
    thumbPath,
    width: variants.display.width,
    height: variants.display.height,
    thumbWidth: variants.thumb.width,
    thumbHeight: variants.thumb.height,
  });
}
