import type { PhotoItem } from '../types';

export function groupPhotosByDate(
  items: PhotoItem[],
): { date: string | null; items: PhotoItem[] }[] {
  const groups: { date: string | null; items: PhotoItem[] }[] = [];
  const index = new Map<string | null, number>();
  for (const item of items) {
    const key = item.capturedOn;
    let at = index.get(key);
    if (at === undefined) {
      at = groups.length;
      index.set(key, at);
      groups.push({ date: key, items: [] });
    }
    groups[at]!.items.push(item);
  }
  return [...groups.filter((g) => g.date !== null), ...groups.filter((g) => g.date === null)];
}

export const gridFileId = (p: PhotoItem) => p.thumbFileId ?? p.fileId;
