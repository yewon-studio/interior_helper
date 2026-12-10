import type { PhotoItem } from '../types';

type T = (key: string) => string;

export function uploaderLabel(t: T, photo: Pick<PhotoItem, 'uploaderRole' | 'uploaderName'>) {
  const role = t(`uploaderRole.${photo.uploaderRole}`);
  return photo.uploaderName ? `${role} · ${photo.uploaderName}` : role;
}
