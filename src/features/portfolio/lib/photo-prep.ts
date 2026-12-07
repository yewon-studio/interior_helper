// 직접 올리는 사진 받는 기준 — 서버(photo-actions)와 화면(브라우저에서 줄이기)이 같이 쓴다
/** 내용으로 확인하는 형식 (sharp format 이름) */
export const PHOTO_TYPES = ['png', 'jpeg', 'webp'] as const;
/** 파일 고르기 창에 넘기는 형식 */
export const PHOTO_ACCEPT = 'image/png,image/jpeg,image/webp';
/** 서버로 보내는 크기 상한 — 서버 액션 본문 한도(1MB) 안 */
export const PHOTO_MAX_BYTES = 950_000;
/** 브라우저에서 먼저 줄일 때 긴 변 (공개 사본은 서버가 다시 2000px·640px 로 만든다) */
export const PHOTO_PREP_EDGE = 1800;
/** 메인에 보이는 사진(슬라이드·사례) 합계 한도 · 올려 둔 전체 한도 — DB 트리거와 같은 값 */
export const MAIN_VISIBLE_MAX = 20;
export const MAIN_ALL_MAX = 40;

export const MAIN_ZONES = ['slide', 'case', 'unsorted'] as const;
export type MainZone = (typeof MAIN_ZONES)[number];

/** 브라우저에서 긴 변 1800px JPEG 로 줄여 1MB 한도 안에 맞춘다. 못 읽으면 원본을 그대로 보내 서버가 판단 */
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
    /* 브라우저가 못 읽는 형식 → 서버가 형식 오류로 알려 준다 */
  }
  return file;
}
