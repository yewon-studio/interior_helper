import type { CSSProperties } from 'react';

export const CUSTOMER_TITLE_FONTS = ['noto_sans', 'noto_serif'] as const;
export type CustomerTitleFont = (typeof CUSTOMER_TITLE_FONTS)[number];
export const CUSTOMER_TITLE_WEIGHTS = [400, 500, 600] as const;
export type CustomerTitleWeight = (typeof CUSTOMER_TITLE_WEIGHTS)[number];

export const DEFAULT_CUSTOMER_TITLE_FONT: CustomerTitleFont = 'noto_sans';
export const DEFAULT_CUSTOMER_TITLE_WEIGHT: CustomerTitleWeight = 600;

export function normalizeTitleFont(raw: unknown): CustomerTitleFont {
  return typeof raw === 'string' && (CUSTOMER_TITLE_FONTS as readonly string[]).includes(raw)
    ? (raw as CustomerTitleFont)
    : DEFAULT_CUSTOMER_TITLE_FONT;
}

export function normalizeTitleWeight(raw: unknown): CustomerTitleWeight {
  const n = Number(raw);
  return (CUSTOMER_TITLE_WEIGHTS as readonly number[]).includes(n)
    ? (n as CustomerTitleWeight)
    : DEFAULT_CUSTOMER_TITLE_WEIGHT;
}

export function customerTitleVars(font: CustomerTitleFont, weight: CustomerTitleWeight) {
  return {
    '--customer-title-font':
      font === 'noto_serif' ? "var(--font-brand-serif), 'Noto Serif KR', serif" : 'inherit',
    '--customer-title-weight': String(weight),
  } as CSSProperties;
}

export const CUSTOMER_TITLE_CLASS =
  '[font-family:var(--customer-title-font,inherit)] [font-weight:var(--customer-title-weight,600)]';
