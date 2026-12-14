import type { BodyFont, TitleFont, TitleWeight } from '../brand';
import type { PageLabels } from './labels';
import { SPACE_GROUPS } from '@/shared/contracts/domain';
import { PORTFOLIO_SPACES, type PortfolioSpace } from '../schema';

export interface PublicImage {
  path: string;
  thumbPath: string;
  width: number;
  height: number;
  caption: string;
}

export interface PublicWorkCard {
  id: string;
  title: string;
  areaLabel: string;
  sizePyeong: number | null;
  spaces: PortfolioSpace[];
  completedOn: string | null;
  durationWeeks: number | null;
  isFeatured: boolean;
  cover: PublicImage | null;
}

export interface PublicWorkImage extends PublicImage {
  id: string;
  thumbWidth: number;
  thumbHeight: number;
  space: PortfolioSpace | null;
  spaceLabel: string;
  role: 'gallery' | 'before' | 'after';
}

export interface PublicCompany {
  slug: string;
  name: string;
  intro?: string;
  contactPhone: string | null;
  contactUrl: string | null;
  pageTone: string;
  logoPath: string | null;
  businessName: string;
  representative: string;
  businessRegNo: string | null;
  address: string;
  csHours: string;
  featuredLimit: number;
  contactEmail?: string | null;
  mailOrderNo?: string | null;
  footerSlogan?: string;
  footerTone?: 'same' | 'soft' | 'deep';
  snsLinks?: string[];
  worksLayout?: WorksLayout;
  galleryFilter?: boolean;
  carouselPer?: 3 | 4;
  titleFont?: TitleFont;
  bodyFont?: BodyFont;
  titleWeight?: TitleWeight;
  mobileWorksLayout?: WorksLayout | null;
  mobileGalleryCols?: 1 | 2;
  siteName?: string | null;
  labels?: PageLabels;
  logoHidden?: boolean;
  logoOnly?: boolean;
  titleLogo?: boolean;
}

export const WORKS_LAYOUTS = ['gallery', 'carousel', 'list'] as const;
export type WorksLayout = (typeof WORKS_LAYOUTS)[number];
export const normalizeWorksLayout = (v: unknown): WorksLayout =>
  (WORKS_LAYOUTS as readonly unknown[]).includes(v) ? (v as WorksLayout) : 'gallery';
export const normalizeCarouselPer = (v: unknown): 3 | 4 => (Number(v) === 4 ? 4 : 3);
export const normalizeMobileLayout = (v: unknown): WorksLayout | null =>
  (WORKS_LAYOUTS as readonly unknown[]).includes(v) ? (v as WorksLayout) : null;
export const normalizeMobileCols = (v: unknown): 1 | 2 => (Number(v) === 1 ? 1 : 2);

export const FEATURED_LIMIT_DEFAULT = 3;
export const FEATURED_LIMIT_MAX = 6;
export const clampFeaturedLimit = (n: unknown) => {
  if (n === null || n === undefined || n === '') return FEATURED_LIMIT_DEFAULT;
  const v = Math.round(Number(n));
  return Number.isFinite(v) ? Math.min(FEATURED_LIMIT_MAX, Math.max(1, v)) : FEATURED_LIMIT_DEFAULT;
};

export const SPACE_DISPLAY_ORDER = [
  'entrance',
  'living',
  'kitchen',
  'bedroom_a',
  'bedroom_b',
  'bedroom_c',
  'bedroom_d',
  'bathroom_a',
  'bathroom_b',
  'bathroom_c',
  'dressing',
  'balcony',
  'utility',
  'common',
  'other',
] as const satisfies readonly PortfolioSpace[];

export const SPACE_TAB_ORDER = [
  'entrance',
  'living',
  'kitchen',
  'bedroom',
  'bedroom_a',
  'bedroom_b',
  'bedroom_c',
  'bedroom_d',
  'bathroom',
  'bathroom_a',
  'bathroom_b',
  'bathroom_c',
  'dressing',
  'balcony',
  'utility',
  'common',
  'other',
] as const satisfies readonly PortfolioSpace[];

export const SPACE_CHIP_ORDER = [
  'entrance',
  'living',
  'kitchen',
  'bedroom',
  'bathroom',
  'dressing',
  'balcony',
  'utility',
  'common',
  'other',
] as const satisfies readonly PortfolioSpace[];

const chipMembers = (chip: PortfolioSpace): readonly string[] =>
  (SPACE_GROUPS as Record<string, readonly string[]>)[chip] ?? [chip];

export function isPortfolioSpace(v: unknown): v is PortfolioSpace {
  return typeof v === 'string' && (PORTFOLIO_SPACES as readonly string[]).includes(v);
}

export function parseSpace(raw: string | string[] | undefined): PortfolioSpace | null {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return isPortfolioSpace(v) ? v : null;
}

export function filterBySpace(works: PublicWorkCard[], space: PortfolioSpace | null) {
  if (!space) return works;
  const members = chipMembers(space);
  return works.filter((w) => w.spaces.some((s) => members.includes(s)));
}

export function spaceCounts(works: PublicWorkCard[]): { space: PortfolioSpace; count: number }[] {
  return SPACE_CHIP_ORDER.map((space) => ({
    space,
    count: filterBySpace(works, space).length,
  })).filter((x) => x.count > 0);
}

export function slideshowWorks(
  works: PublicWorkCard[],
  limit: number = FEATURED_LIMIT_DEFAULT,
): (PublicWorkCard & { cover: PublicImage })[] {
  const n = clampFeaturedLimit(limit);
  const withCover = works.filter((w): w is PublicWorkCard & { cover: PublicImage } => !!w.cover);
  const featured = withCover.filter((w) => w.isFeatured).slice(0, n);
  const ids = new Set(featured.map((w) => w.id));
  return [...featured, ...withCover.filter((w) => !ids.has(w.id))].slice(0, n);
}

export function metaLine(
  w: Pick<PublicWorkCard, 'areaLabel' | 'sizePyeong' | 'completedOn' | 'durationWeeks'>,
  label: { pyeong: (n: string) => string; weeks: (n: number) => string },
): string {
  const size =
    w.sizePyeong === null
      ? null
      : label.pyeong(
          Number.isInteger(w.sizePyeong) ? String(w.sizePyeong) : w.sizePyeong.toFixed(1),
        );
  const weeks = w.durationWeeks ? label.weeks(w.durationWeeks) : null;
  const ym = w.completedOn
    ? `${w.completedOn.slice(0, 4)}. ${Number(w.completedOn.slice(5, 7))}.`
    : null;
  return [w.areaLabel || null, size, weeks, ym].filter(Boolean).join(' · ');
}

export function beforeAfterPair(images: PublicWorkImage[]) {
  const before = images.find((i) => i.role === 'before');
  const after = images.find((i) => i.role === 'after');
  return before && after ? { before, after } : null;
}

export interface SpaceTab {
  key: string;
  space: PortfolioSpace | null;
  spaceLabel: string;
  items: PublicWorkImage[];
}

export function buildSpaceTabs(images: PublicWorkImage[]): SpaceTab[] {
  const shown = images.filter((i) => i.role !== 'before');
  const tabs: SpaceTab[] = [];
  for (const space of [...SPACE_TAB_ORDER, null] as const) {
    const inSpace = shown.filter((i) => i.space === space);
    const labels = [...new Set(inSpace.map((i) => i.spaceLabel.trim()))].sort((a, b) =>
      a.localeCompare(b, 'ko'),
    );
    for (const spaceLabel of labels) {
      tabs.push({
        key: `${space ?? 'none'}:${spaceLabel}`,
        space,
        spaceLabel,
        items: inSpace.filter((i) => i.spaceLabel.trim() === spaceLabel),
      });
    }
  }
  const all = tabs.flatMap((t) => t.items);
  return all.length ? [{ key: 'all', space: null, spaceLabel: '', items: all }, ...tabs] : [];
}

export function stepIndex(index: number, delta: number, total: number): number {
  if (total <= 0) return 0;
  return (((index + delta) % total) + total) % total;
}

export function footerRows(c: PublicCompany): [key: string, value: string][] {
  return (
    [
      ['businessName', c.businessName || c.name],
      ['representative', c.representative],
      ['businessRegNo', c.businessRegNo ?? ''],
      ['mailOrderNo', c.mailOrderNo ?? ''],
      ['address', c.address],
    ] as [string, string][]
  ).filter(([, v]) => v.trim() !== '');
}
