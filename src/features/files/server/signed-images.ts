import 'server-only';
import type { FileImageSize } from '@/shared/contracts/domain';
import { IMAGE_FORMATS, FORMAT_MIME } from '@/features/files/lib/rules';
import { SIGNED_URL_TTL_SECONDS } from '@/features/files/server/download';
import { pickImage } from '@/features/files/server/image-pick';
import { logger } from '@/shared/lib/logger';
import { createAdminSupabase } from '@/shared/lib/supabase/admin';
import { createServerSupabase } from '@/shared/lib/supabase/server';

export type SignedImages = Record<string, string>;

const LOOKUP_CHUNK = 50;
export const SIGN_DEADLINE_MS = 1_500;
const IMAGE_MIMES = IMAGE_FORMATS.map((f) => FORMAT_MIME[f]);

/**
 * 목록 이미지의 서명 URL 을 한 번에 만든다. 사용자 권한으로 조회되는 파일만 서명하고,
 * 빠지거나 실패하거나 제한 시간을 넘긴 이미지는 FileImage 가 /api/files 로 받는다.
 */
export async function signImages(
  fileIds: readonly (string | null)[],
  size: FileImageSize,
): Promise<SignedImages> {
  const ids = [...new Set(fileIds.filter((id): id is string => !!id))];
  if (!ids.length) return {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<SignedImages>((resolve) => {
    timer = setTimeout(() => {
      logger.warn('file.sign_images.timeout', { durationMs: SIGN_DEADLINE_MS });
      resolve({});
    }, SIGN_DEADLINE_MS);
  });
  return Promise.race([signAll(ids, size), deadline]).finally(() => clearTimeout(timer));
}

async function signAll(ids: string[], size: FileImageSize): Promise<SignedImages> {
  try {
    const supabase = await createServerSupabase();
    const chunks = Array.from({ length: Math.ceil(ids.length / LOOKUP_CHUNK) }, (_, i) =>
      ids.slice(i * LOOKUP_CHUNK, (i + 1) * LOOKUP_CHUNK).join(','),
    );
    const results = await Promise.all(
      chunks.map((list) =>
        supabase
          .from('files')
          .select('id, kind, bucket, path, status, mime, derived_from')
          .or(`id.in.(${list}),derived_from.in.(${list})`),
      ),
    );
    const failed = results.find((r) => r.error)?.error;
    if (failed) {
      logger.warn('file.sign_images.select_failed', { dbCode: failed.code });
      return {};
    }
    const rows = results.flatMap((r) => r.data ?? []);
    const byBucket = new Map<string, Map<string, string[]>>();
    for (const id of ids) {
      const file = pickImage(rows, id, size);
      if (!file || !IMAGE_MIMES.includes(file.mime)) continue;
      const paths = byBucket.get(file.bucket) ?? new Map<string, string[]>();
      paths.set(file.path, [...(paths.get(file.path) ?? []), id]);
      byBucket.set(file.bucket, paths);
    }
    const signed: SignedImages = {};
    const admin = createAdminSupabase();
    await Promise.all(
      [...byBucket].map(async ([bucket, paths]) => {
        const { data, error } = await admin.storage
          .from(bucket)
          .createSignedUrls([...paths.keys()], SIGNED_URL_TTL_SECONDS);
        if (error) logger.warn('file.sign_images.sign_failed', {});
        for (const item of data ?? []) {
          if (item.error || !item.path || !item.signedUrl) continue;
          for (const id of paths.get(item.path) ?? []) signed[id] = item.signedUrl;
        }
      }),
    );
    return signed;
  } catch (e) {
    logger.warn('file.sign_images.failed', { action: e instanceof Error ? e.name : 'unknown' });
    return {};
  }
}
