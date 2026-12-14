import type { MaterialSpace } from '@/shared/contracts/domain';

export type Space = MaterialSpace | null;
export interface Orderable {
  id: string;
  space: Space;
  isMain: boolean;
}
export interface SpaceGroup<T extends Orderable> {
  space: Space;
  items: T[];
}

export function groupBySpace<T extends Orderable>(items: T[]): SpaceGroup<T>[] {
  const groups: SpaceGroup<T>[] = [];
  for (const d of items) {
    const g = groups.find((x) => x.space === d.space);
    if (g) g.items.push(d);
    else groups.push({ space: d.space, items: [d] });
  }
  for (const g of groups) {
    const i = g.items.findIndex((d) => d.isMain);
    if (i > 0) g.items.unshift(...g.items.splice(i, 1));
  }
  return groups;
}

export const flattenIds = <T extends Orderable>(groups: SpaceGroup<T>[]) =>
  groups.flatMap((g) => g.items.map((d) => d.id));

function swap<T>(list: T[], i: number, j: number) {
  const next = [...list];
  [next[i], next[j]] = [next[j]!, next[i]!];
  return next;
}

export function moveWithinSpace<T extends Orderable>(
  groups: SpaceGroup<T>[],
  id: string,
  direction: 'up' | 'down',
): string[] | 'missing' | 'edge' {
  const gi = groups.findIndex((g) => g.items.some((d) => d.id === id));
  if (gi < 0) return 'missing';
  const items = groups[gi]!.items;
  const i = items.findIndex((d) => d.id === id);
  const j = direction === 'up' ? i - 1 : i + 1;
  if (j < 0 || j >= items.length) return 'edge';
  const next = groups.map((g, k) => (k === gi ? { ...g, items: swap(items, i, j) } : g));
  return flattenIds(next);
}

export function moveSpace<T extends Orderable>(
  groups: SpaceGroup<T>[],
  space: Space,
  direction: 'up' | 'down',
): string[] | 'missing' | 'edge' {
  const i = groups.findIndex((g) => g.space === space);
  if (i < 0) return 'missing';
  const j = direction === 'up' ? i - 1 : i + 1;
  if (j < 0 || j >= groups.length) return 'edge';
  return flattenIds(swap(groups, i, j));
}

export interface HeroCandidate extends Orderable {
  previewFileId: string | null;
  updatedAt: string;
}
export function pickHero<T extends HeroCandidate>(items: T[]): T | null {
  const main = items.find((d) => d.isMain && d.previewFileId);
  if (main) return main;
  const withImage = items.filter((d) => d.previewFileId);
  if (withImage.length === 0) return null;
  return withImage.reduce((a, b) => (b.updatedAt > a.updatedAt ? b : a));
}

export function parseSpaceParam(
  raw: string | undefined,
  spaces: readonly string[],
): { mode: 'hero' } | { mode: 'all' } | { mode: 'space'; space: Space } {
  if (raw === undefined || raw === '') return { mode: 'hero' };
  if (raw === 'all') return { mode: 'all' };
  if (raw === 'whole') return { mode: 'space', space: null };
  if (spaces.includes(raw)) return { mode: 'space', space: raw as Space };
  return { mode: 'hero' };
}
