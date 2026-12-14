import {
  HOME_SECTION_KEYS,
  type HomeSectionKey,
  type HomeSections,
} from '@/shared/contracts/domain';

export const DEFAULT_HOME_SECTIONS: HomeSections = (
  ['overview', 'documents', 'recent', 'schedule'] as const
).map((key) => ({ key, visible: true }));

export function normalizeHomeSections(raw: unknown): HomeSections {
  if (!Array.isArray(raw)) return DEFAULT_HOME_SECTIONS;
  const seen = new Set<HomeSectionKey>();
  const out: HomeSections = [];
  for (const e of raw) {
    if (!e || typeof e !== 'object') continue;
    const key = (e as { key?: unknown }).key;
    const visible = (e as { visible?: unknown }).visible;
    if (typeof key === 'string' && (HOME_SECTION_KEYS as readonly string[]).includes(key)) {
      const k = key as HomeSectionKey;
      if (!seen.has(k)) {
        seen.add(k);
        out.push({ key: k, visible: visible !== false });
      }
    }
  }
  for (const key of HOME_SECTION_KEYS) if (!seen.has(key)) out.push({ key, visible: true });
  return out;
}

export function moveSection(sections: HomeSections, index: number, dir: -1 | 1): HomeSections {
  const target = index + dir;
  if (target < 0 || target >= sections.length) return sections;
  const next = [...sections];
  const a = next[index];
  const b = next[target];
  if (!a || !b) return sections;
  next[index] = b;
  next[target] = a;
  return next;
}
