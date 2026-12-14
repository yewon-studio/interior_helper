import type { PortfolioSpace } from '../schema';

export interface ManageWork {
  id: string;
  version: number;
  projectId: string | null;
  editable: boolean;
  title: string;
  areaLabel: string;
  sizePyeong: number | null;
  durationWeeks: number | null;
  completedOn: string | null;
  status: 'draft' | 'published';
  isFeatured: boolean;
  coverThumbPath: string | null;
  photoCount: number;
  sortOrder: number;
}

export function featuredState(works: ManageWork[], limit: number) {
  const count = works.filter((w) => w.isFeatured).length;
  return { count, limit, full: count >= limit, over: count > limit };
}

export function canToggleFeatured(w: ManageWork, works: ManageWork[], limit: number) {
  if (w.isFeatured) return true;
  return !!w.coverThumbPath && !featuredState(works, limit).full;
}

export function moveWork(works: ManageWork[], id: string, delta: -1 | 1) {
  const list = [...works];
  const i = list.findIndex((w) => w.id === id);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= list.length) return null;
  [list[i], list[j]] = [list[j]!, list[i]!];
  return list.map((w, k) => ({ id: w.id, baseVersion: w.version, sortOrder: k }));
}

export interface PickedImage {
  sourceFileId: string;
  space: PortfolioSpace | null;
  spaceLabel: string;
  role: 'gallery' | 'before' | 'after';
}

export function setRole(
  picks: PickedImage[],
  fileId: string,
  role: PickedImage['role'],
): PickedImage[] {
  return picks.map((p) => {
    if (p.sourceFileId === fileId) return { ...p, role };
    if (role !== 'gallery' && p.role === role) return { ...p, role: 'gallery' };
    return p;
  });
}

export function chooseCover(added: { imageId: string; role: PickedImage['role'] }[]) {
  return (
    (added.find((a) => a.role === 'after') ?? added.find((a) => a.role === 'gallery') ?? null)
      ?.imageId ?? null
  );
}

export interface WorkFields {
  title: string;
  areaLabel: string;
  sizePyeong: number | null;
  durationWeeks: number | null;
  completedOn: string | null;
  spaces: string[];
  summary: string;
}
export function workPatch(before: WorkFields, after: WorkFields): Partial<WorkFields> {
  const out: Partial<WorkFields> = {};
  (Object.keys(after) as (keyof WorkFields)[]).forEach((k) => {
    const a = before[k];
    const b = after[k];
    const same =
      Array.isArray(a) && Array.isArray(b)
        ? [...a].sort().join() === [...b].sort().join()
        : a === b;
    if (!same) (out as Record<string, unknown>)[k] = b;
  });
  return out;
}

export function numOrNull(v: string): number | null {
  const s = v.trim();
  return s === '' ? null : Number(s);
}
