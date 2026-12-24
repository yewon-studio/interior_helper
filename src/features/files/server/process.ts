import 'server-only';
import exifr from 'exifr';
import sharp from 'sharp';
import {
  DERIVED_FILE_KINDS,
  FILE_RULES,
  IMAGE_MAX_PIXELS,
  THUMB_WIDTH,
  type DerivedFileKind,
  type FileKind,
} from '@/shared/contracts/domain';
import {
  buildThumb,
  buildView,
  isSmaller,
  type ImageVariant,
} from '@/features/files/server/image-variants';
import {
  exifDateToYmd,
  FORMAT_MIME,
  formatMatches,
  IMAGE_FORMATS,
  SNIFF_BYTES,
  sniffFormat,
  type RejectReason,
  type UploadKind,
} from '@/features/files/lib/rules';

export type InspectResult =
  | { status: 'rejected'; reason: RejectReason }
  | {
      status: 'ready';
      bytes: Buffer;
      mime: string;
      reencoded: boolean;
      width?: number;
      height?: number;
      capturedOn?: string;
      thumb?: ImageVariant;
      view?: ImageVariant;
    };

const isDerived = (kind: FileKind): kind is DerivedFileKind =>
  (DERIVED_FILE_KINDS as readonly string[]).includes(kind);

export async function inspectAndNormalize(
  kind: FileKind,
  fileName: string,
  original: Buffer,
): Promise<InspectResult> {
  if (isDerived(kind)) return { status: 'rejected', reason: 'type' };
  const uploadKind: UploadKind = kind;
  if (original.length === 0 || original.length > FILE_RULES[uploadKind].maxBytes) {
    return { status: 'rejected', reason: 'size' };
  }
  const format = sniffFormat(original.subarray(0, SNIFF_BYTES));
  if (!format || !formatMatches(uploadKind, fileName, format)) {
    return { status: 'rejected', reason: 'type' };
  }
  if (!IMAGE_FORMATS.includes(format)) {
    return { status: 'ready', bytes: original, mime: FORMAT_MIME[format], reencoded: false };
  }

  let meta: Awaited<ReturnType<ReturnType<typeof sharp>['metadata']>>;
  try {
    meta = await sharp(original, { limitInputPixels: false }).metadata();
  } catch {
    return { status: 'rejected', reason: 'corrupt' };
  }
  if (!meta.width || !meta.height) return { status: 'rejected', reason: 'corrupt' };
  if (meta.width * meta.height > IMAGE_MAX_PIXELS) return { status: 'rejected', reason: 'pixels' };

  let capturedOn: string | undefined;
  if (kind === 'photo_original') {
    try {
      const exif = (await exifr.parse(original, {
        pick: ['DateTimeOriginal', 'CreateDate'],
        reviveValues: false,
      })) as { DateTimeOriginal?: unknown; CreateDate?: unknown } | undefined;
      capturedOn = exifDateToYmd(exif?.DateTimeOriginal) ?? exifDateToYmd(exif?.CreateDate);
    } catch {
      capturedOn = undefined;
    }
  }

  try {
    const pipeline = sharp(original, { limitInputPixels: IMAGE_MAX_PIXELS }).rotate();
    const encoded =
      format === 'png'
        ? pipeline.png()
        : format === 'webp'
          ? pipeline.webp({ quality: 90 })
          : pipeline.jpeg({ quality: 90, mozjpeg: true });
    const { data, info } = await encoded.toBuffer({ resolveWithObject: true });

    let thumb: ImageVariant | undefined;
    let view: ImageVariant | undefined;
    if (kind !== 'company_logo') {
      const optional = (v: Promise<ImageVariant>) =>
        v.then((r) => (isSmaller(r, data) ? r : undefined)).catch(() => undefined);
      const small = buildThumb(data, THUMB_WIDTH);
      [thumb, view] = await Promise.all([
        kind === 'photo_original' ? small : optional(small),
        optional(buildView(data)),
      ]);
    }
    return {
      status: 'ready',
      bytes: data,
      mime: FORMAT_MIME[format],
      reencoded: true,
      width: info.width,
      height: info.height,
      capturedOn,
      thumb,
      view,
    };
  } catch {
    return { status: 'rejected', reason: 'corrupt' };
  }
}
