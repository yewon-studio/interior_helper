import 'server-only';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { FILE_IMAGE_SIZES, type FileImageSize } from '@/shared/contracts/domain';
import { logger, newRef } from '@/shared/lib/logger';
import { createAdminSupabase } from '@/shared/lib/supabase/admin';
import { createServerSupabase } from '@/shared/lib/supabase/server';

const NO_STORE = { 'Cache-Control': 'no-store' } as const;
export const SIGNED_URL_TTL_SECONDS = 60;
const INLINE_MIMES = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/webp']);

const notFound = () => new NextResponse(null, { status: 404, headers: NO_STORE });

const VARIANT_KINDS: Record<FileImageSize, readonly string[]> = {
  thumb: ['image_thumb', 'photo_thumb'],
  view: ['image_view'],
};

export const parseImageSize = (raw: string | null): FileImageSize | null =>
  FILE_IMAGE_SIZES.find((s) => s === raw) ?? null;

export async function respondWithFile(
  fileId: string,
  download: boolean,
  size: FileImageSize | null = null,
): Promise<NextResponse> {
  if (!z.uuid().safeParse(fileId).success) return notFound();

  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  const userId = auth.user?.id;
  if (!userId) return notFound();

  const wanted = size && !download ? VARIANT_KINDS[size] : null;
  const query = supabase
    .from('files')
    .select('id, kind, bucket, path, original_name, status, mime, derived_from');
  const { data: rows, error: selectError } = await (wanted
    ? query.or(`id.eq.${fileId},derived_from.eq.${fileId}`)
    : query.eq('id', fileId));
  if (selectError) {
    logger.warn('file.download.select_failed', {
      ref: newRef(),
      objectId: fileId,
      userId,
      dbCode: selectError.code,
    });
    return notFound();
  }
  const original = rows?.find((r) => r.id === fileId);
  if (!original || original.status !== 'ready') return notFound();
  const variant = wanted
    ? rows?.find(
        (r) => r.derived_from === fileId && r.status === 'ready' && wanted.includes(r.kind),
      )
    : undefined;
  const file = variant ?? original;

  const inline = !download && INLINE_MIMES.has(file.mime ?? '');
  const admin = createAdminSupabase();
  const { data, error } = await admin.storage
    .from(file.bucket)
    .createSignedUrl(
      file.path,
      SIGNED_URL_TTL_SECONDS,
      inline ? undefined : { download: file.original_name },
    );
  if (error || !data) {
    const ref = newRef();
    logger.error('file.download.sign_failed', { ref, objectId: file.id, userId });
    return new NextResponse(null, { status: 500, headers: NO_STORE });
  }
  const res = NextResponse.redirect(data.signedUrl, 302);
  res.headers.set('Cache-Control', 'no-store');
  return res;
}
