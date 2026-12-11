import { format, isValid } from 'date-fns';

export function exifDateToYmd(d: Date | null | undefined): string | null {
  if (!d || !isValid(d)) return null;
  return format(d, 'yyyy-MM-dd');
}

export async function readExifDate(file: File): Promise<string | null> {
  try {
    const { default: exifr } = await import('exifr');
    const tags = (await exifr.parse(file, ['DateTimeOriginal', 'CreateDate'])) as
      | { DateTimeOriginal?: Date; CreateDate?: Date }
      | undefined;
    return exifDateToYmd(tags?.DateTimeOriginal ?? tags?.CreateDate ?? null);
  } catch {
    return null;
  }
}
