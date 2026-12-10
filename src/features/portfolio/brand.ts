import type { CSSProperties } from 'react';
import { PAGE_TONES } from '@/features/core/page-theme';

export const PORTFOLIO_TONES = [
  'default',
  'paper',
  ...PAGE_TONES.filter((t) => t !== 'default'),
] as const;
export type PortfolioTone = 'default' | 'paper' | Exclude<(typeof PAGE_TONES)[number], 'default'>;
export const normalizePortfolioTone = (v: unknown): PortfolioTone =>
  typeof v === 'string' && (PORTFOLIO_TONES as readonly string[]).includes(v)
    ? (v as PortfolioTone)
    : 'default';

export const TONE_HEX: Record<PortfolioTone, { canvas: string; surface: string }> = {
  default: { canvas: '#FFFFFF', surface: '#F7F6F3' },
  paper: { canvas: '#F5F1E9', surface: '#FBF8F2' },
  ivory: { canvas: '#F4EEE3', surface: '#FBF8F2' },
  sand: { canvas: '#E9DCC8', surface: '#F7F1E7' },
  greige: { canvas: '#E3DED6', surface: '#F4F1EC' },
  sage: { canvas: '#DDE4D8', surface: '#F1F4EE' },
  mist: { canvas: '#DCE3EA', surface: '#F0F3F6' },
  clay: { canvas: '#ECD9CB', surface: '#F8EFE8' },
};

export const BRAND = {
  foreground: '#2C2C2C',
  mutedForeground: '#625C53',
  muted: '#EDE7DE',
  border: '#DDD5C8',
  input: '#91897F',
  primary: '#484D49',
  primaryForeground: '#FFFFFF',
  accent: '#E8E1D6',
  card: '#FFFFFF',
} as const;

export function brandStyle(tone: PortfolioTone): CSSProperties {
  const t = TONE_HEX[tone] ?? TONE_HEX.default;
  return {
    colorScheme: 'light',
    '--background': t.canvas,
    '--foreground': BRAND.foreground,
    '--card': BRAND.card,
    '--card-foreground': BRAND.foreground,
    '--popover': BRAND.card,
    '--popover-foreground': BRAND.foreground,
    '--muted': BRAND.muted,
    '--muted-foreground': BRAND.mutedForeground,
    '--border': BRAND.border,
    '--input': BRAND.input,
    '--primary': BRAND.primary,
    '--primary-foreground': BRAND.primaryForeground,
    '--ring': BRAND.primary,
    '--secondary': BRAND.muted,
    '--secondary-foreground': BRAND.foreground,
    '--accent': BRAND.accent,
    '--accent-foreground': BRAND.foreground,
    '--brand-surface': t.surface,
    backgroundColor: t.canvas,
    color: BRAND.foreground,
  } as CSSProperties;
}

const titleFamily = 'font-[family-name:var(--pf-title,var(--font-noto-sans))] tracking-[-0.02em]';
export const serif = `${titleFamily} [font-weight:var(--pf-title-weight,600)]`;
export const serifOnPhoto = `${titleFamily} [font-weight:max(500,var(--pf-title-weight,600))]`;

export const TITLE_FONTS = ['serif', 'pretendard', 'noto_sans', 'system'] as const;
export const BODY_FONTS = ['pretendard', 'noto_sans', 'system'] as const;
export type TitleFont = (typeof TITLE_FONTS)[number];
export type BodyFont = (typeof BODY_FONTS)[number];
export const TITLE_WEIGHTS = [400, 500, 600] as const;
export type TitleWeight = (typeof TITLE_WEIGHTS)[number];
export const normalizeTitleWeight = (v: unknown): TitleWeight => {
  const n = Number(v);
  return n === 400 || n === 500 ? n : 600;
};

const SYSTEM_GOTHIC =
  '"Malgun Gothic","맑은 고딕","Apple SD Gothic Neo",-apple-system,"Noto Sans KR",sans-serif';
export const FONT_STACK: Record<TitleFont, string> = {
  serif: 'var(--font-brand-serif,"Noto Serif KR"),serif',
  pretendard: 'var(--font-pretendard,"Pretendard Variable"),"Pretendard",system-ui,sans-serif',
  noto_sans: 'var(--font-noto-sans,"Noto Sans KR"),sans-serif',
  system: SYSTEM_GOTHIC,
};

export const normalizeTitleFont = (v: unknown): TitleFont =>
  (TITLE_FONTS as readonly unknown[]).includes(v) ? (v as TitleFont) : 'noto_sans';
export const normalizeBodyFont = (v: unknown): BodyFont =>
  (BODY_FONTS as readonly unknown[]).includes(v) ? (v as BodyFont) : 'noto_sans';

export function fontStyle(title: unknown, body: unknown, weight?: unknown): CSSProperties {
  return {
    '--pf-title': FONT_STACK[normalizeTitleFont(title)],
    '--pf-title-weight': String(normalizeTitleWeight(weight)),
    fontFamily: FONT_STACK[normalizeBodyFont(body)],
  } as CSSProperties;
}

export const FOOTER_TONES = ['same', 'soft', 'deep'] as const;
export type FooterTone = (typeof FOOTER_TONES)[number];

export const FOOTER_HEX: Record<PortfolioTone, { soft: string; deep: string }> = {
  default: { soft: '#F2F0EC', deep: '#2A2926' },
  paper: { soft: '#EAE4D8', deep: '#2A2926' },
  ivory: { soft: '#E9E0D0', deep: '#2E2A24' },
  sand: { soft: '#DCCBB2', deep: '#3B3328' },
  greige: { soft: '#D6CFC4', deep: '#33312D' },
  sage: { soft: '#CDD7C6', deep: '#2E3830' },
  mist: { soft: '#CBD5DF', deep: '#2B333B' },
  clay: { soft: '#E0C7B5', deep: '#3D2F28' },
};

export function footerColors(tone: PortfolioTone, footer: FooterTone) {
  const t = TONE_HEX[tone] ?? TONE_HEX.default;
  const f = FOOTER_HEX[tone] ?? FOOTER_HEX.default;
  if (footer === 'deep')
    return {
      bg: f.deep,
      fg: '#F2EEE7',
      muted: '#B3ACA2',
      line: 'rgba(255,255,255,.14)',
      topLine: 'transparent',
    };
  if (footer === 'soft')
    return {
      bg: f.soft,
      fg: BRAND.foreground,
      muted: '#524C45',
      line: 'rgba(44,44,44,.14)',
      topLine: 'transparent',
    };
  return {
    bg: t.canvas,
    fg: BRAND.foreground,
    muted: BRAND.mutedForeground,
    line: BRAND.border,
    topLine: BRAND.border,
  };
}

export function normalizeFooterTone(v: unknown): FooterTone {
  return v === 'same' || v === 'deep' ? v : 'soft';
}
