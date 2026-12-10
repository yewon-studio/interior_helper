export const LABEL_KEYS = [
  'introKicker',
  'worksKicker',
  'worksTitle',
  'followUs',
  'contact',
] as const;
export type LabelKey = (typeof LABEL_KEYS)[number];
export type PageLabels = Partial<Record<LabelKey, string | false>>;

export const LABEL_MAX: Record<LabelKey, number> = {
  introKicker: 30,
  worksKicker: 30,
  worksTitle: 20,
  followUs: 30,
  contact: 30,
};
export const canHide = (k: LabelKey) => k !== 'worksTitle';

export function cleanLabels(raw: unknown): PageLabels {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: PageLabels = {};
  for (const k of LABEL_KEYS) {
    const v = (raw as Record<string, unknown>)[k];
    if (v === false && canHide(k)) out[k] = false;
    else if (typeof v === 'string') {
      const s = v.trim();
      if (s && [...s].length <= LABEL_MAX[k]) out[k] = s;
    }
  }
  return out;
}

export function labelText(
  labels: PageLabels | undefined,
  key: LabelKey,
  fallback: string,
): string | null {
  const v = labels?.[key];
  if (v === false) return canHide(key) ? null : fallback;
  return v ? v : fallback;
}
