import sharp from 'sharp';

export const VIEW_EDGE = 1600;

export interface ImageVariant {
  bytes: Buffer;
  width: number;
  height: number;
}

async function toWebp(
  source: Buffer,
  size: { width: number; height?: number },
  quality: number,
): Promise<ImageVariant> {
  const { data, info } = await sharp(source)
    .rotate()
    .resize({ ...size, fit: 'inside', withoutEnlargement: true })
    .webp({ quality })
    .toBuffer({ resolveWithObject: true });
  return { bytes: data, width: info.width, height: info.height };
}

export const buildThumb = (source: Buffer, width: number) => toWebp(source, { width }, 80);

export const buildView = (source: Buffer) =>
  toWebp(source, { width: VIEW_EDGE, height: VIEW_EDGE }, 82);

export const isSmaller = (variant: ImageVariant, source: Buffer) =>
  variant.bytes.length < source.length;
