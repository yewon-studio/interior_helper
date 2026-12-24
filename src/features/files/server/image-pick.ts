import type { FileImageSize, FileKind } from '@/shared/contracts/domain';

const VARIANT_KINDS: Record<FileImageSize, readonly FileKind[]> = {
  thumb: ['image_thumb', 'photo_thumb'],
  view: ['image_view'],
};

interface ImageRow {
  id: string;
  kind: FileKind;
  status: string;
  derived_from: string | null;
}

export function pickImage<T extends ImageRow>(
  rows: readonly T[],
  fileId: string,
  size: FileImageSize | null,
): T | null {
  const original = rows.find((r) => r.id === fileId);
  if (original?.status !== 'ready') return null;
  if (!size) return original;
  const kinds = VARIANT_KINDS[size];
  return (
    rows.find((r) => r.derived_from === fileId && r.status === 'ready' && kinds.includes(r.kind)) ??
    original
  );
}
