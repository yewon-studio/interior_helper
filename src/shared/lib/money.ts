export type MoneyLocale = 'ko' | 'en';

const grouped = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

export function formatWon(amount: number, locale: MoneyLocale): string {
  if (!Number.isInteger(amount)) throw new Error(`금액은 원 단위 정수입니다: ${amount}`);
  const n = grouped.format(amount);
  return locale === 'ko' ? `${n}원` : `₩${n}`;
}
