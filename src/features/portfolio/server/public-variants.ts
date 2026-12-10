import 'server-only';
import sharp from 'sharp';
import { IMAGE_MAX_PIXELS } from '@/shared/contracts/domain';

export const PUBLIC_LONG_EDGE = 2000;
export const PUBLIC_THUMB_EDGE = 640;
export const PUBLIC_QUALITY = 82;
export const PUBLIC_THUMB_QUALITY = 76;

export interface PublicVariant {
  bytes: Buffer;
  width: number;
  height: number;
}

export type PublicVariantsResult =
  | { status: 'ok'; display: PublicVariant; thumb: PublicVariant }
  | { status: 'rejected'; reason: 'corrupt' | 'pixels' };

export async function buildPublicVariants(original: Buffer): Promise<PublicVariantsResult> {
  let meta: Awaited<ReturnType<ReturnType<typeof sharp>['metadata']>>;
  try {
    meta = await sharp(original, { limitInputPixels: false }).metadata();
  } catch {
    return { status: 'rejected', reason: 'corrupt' };
  }
  if (!meta.width || !meta.height) return { status: 'rejected', reason: 'corrupt' };
  if (meta.width * meta.height > IMAGE_MAX_PIXELS) return { status: 'rejected', reason: 'pixels' };

  try {
    const make = (edge: number, quality: number) =>
      sharp(original, { limitInputPixels: IMAGE_MAX_PIXELS })
        .rotate()
        .resize({ width: edge, height: edge, fit: 'inside', withoutEnlargement: true })
        .toColorspace('srgb')
        .webp({ quality, effort: 4 })
        .toBuffer({ resolveWithObject: true });
    const [d, t] = await Promise.all([
      make(PUBLIC_LONG_EDGE, PUBLIC_QUALITY),
      make(PUBLIC_THUMB_EDGE, PUBLIC_THUMB_QUALITY),
    ]);
    return {
      status: 'ok',
      display: { bytes: d.data, width: d.info.width, height: d.info.height },
      thumb: { bytes: t.data, width: t.info.width, height: t.info.height },
    };
  } catch {
    return { status: 'rejected', reason: 'corrupt' };
  }
}

export function publicPaths(companyId: string, workId: string, imageId: string) {
  const base = `${companyId}/${workId}/${imageId}`;
  return { path: `${base}.webp`, thumbPath: `${base}_t.webp` };
}

export function publicLogoPath(companyId: string, logoCopyId: string) {
  return `${companyId}/logo/${logoCopyId}.webp`;
}
