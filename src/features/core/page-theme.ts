import { PORTAL_TABS, type PortalTab } from '@/shared/contracts/screens';

export const PAGE_TONES = ['default', 'ivory', 'sand', 'greige', 'sage', 'mist', 'clay'] as const;
export type PageTone = (typeof PAGE_TONES)[number];
export const DEFAULT_PAGE_TONE: PageTone = 'default';

export type PageImages = Partial<Record<PortalTab, string>>;

export const PAGE_TONE_CLASS: Record<PageTone, string> = {
  default: '[--page-canvas:var(--background)] [--page-surface:var(--background)]',
  ivory:
    '[--page-canvas:#f4eee3] [--page-surface:#fbf8f2] dark:[--page-canvas:#1c1915] dark:[--page-surface:#24201b]',
  sand: '[--page-canvas:#e9dcc8] [--page-surface:#f7f1e7] dark:[--page-canvas:#221c14] dark:[--page-surface:#2b241b]',
  greige:
    '[--page-canvas:#e3ded6] [--page-surface:#f4f1ec] dark:[--page-canvas:#1e1c19] dark:[--page-surface:#272421]',
  sage: '[--page-canvas:#dde4d8] [--page-surface:#f1f4ee] dark:[--page-canvas:#171c18] dark:[--page-surface:#1f2620]',
  mist: '[--page-canvas:#dce3ea] [--page-surface:#f0f3f6] dark:[--page-canvas:#161b20] dark:[--page-surface:#1e242b]',
  clay: '[--page-canvas:#ecd9cb] [--page-surface:#f8efe8] dark:[--page-canvas:#241912] dark:[--page-surface:#2d211a]',
};

export const PAGE_TONE_SWATCH: Record<PageTone, string> = {
  default: 'bg-background',
  ivory: 'bg-[#f4eee3] dark:bg-[#1c1915]',
  sand: 'bg-[#e9dcc8] dark:bg-[#221c14]',
  greige: 'bg-[#e3ded6] dark:bg-[#1e1c19]',
  sage: 'bg-[#dde4d8] dark:bg-[#171c18]',
  mist: 'bg-[#dce3ea] dark:bg-[#161b20]',
  clay: 'bg-[#ecd9cb] dark:bg-[#241912]',
};

export function normalizePageTone(raw: unknown): PageTone {
  return typeof raw === 'string' && (PAGE_TONES as readonly string[]).includes(raw)
    ? (raw as PageTone)
    : DEFAULT_PAGE_TONE;
}

export function normalizePageImages(raw: unknown): PageImages {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: PageImages = {};
  for (const tab of PORTAL_TABS) {
    const v = (raw as Record<string, unknown>)[tab];
    if (typeof v === 'string' && v) out[tab] = v;
  }
  return out;
}
