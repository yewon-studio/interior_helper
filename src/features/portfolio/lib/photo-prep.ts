export const PHOTO_TYPES = ['png', 'jpeg', 'webp'] as const;
export const PHOTO_ACCEPT = 'image/png,image/jpeg,image/webp';
export const PHOTO_MAX_BYTES = 950_000;
export const PHOTO_PREP_EDGE = 1800;
export const MAIN_VISIBLE_MAX = 20;
export const MAIN_ALL_MAX = 40;

export const MAIN_ZONES = ['slide', 'case', 'unsorted'] as const;
export type MainZone = (typeof MAIN_ZONES)[number];

export async function shrinkPhoto(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, PHOTO_PREP_EDGE / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext('2d')?.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    for (const q of [0.86, 0.78, 0.7, 0.6, 0.5]) {
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', q));
      if (blob && blob.size <= PHOTO_MAX_BYTES) return blob;
    }
  } catch {
    // 브라우저가 못 읽는 형식이면 원본을 넘겨 서버에서 형식 오류로 안내
  }
  return file;
}
