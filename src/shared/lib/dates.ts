import { TZDate } from '@date-fns/tz';
import { format } from 'date-fns';
import { enUS, ko } from 'date-fns/locale';

export const KST = 'Asia/Seoul';
export type DateLocale = 'ko' | 'en';

const YMD = /^(\d{4})-(\d{2})-(\d{2})$/;
const HM = /^(\d{2}):(\d{2})(?::\d{2})?$/;

function kst(value: string | Date | number): TZDate {
  return new TZDate(new Date(value).getTime(), KST);
}

function calendar(ymd: string): TZDate {
  const m = YMD.exec(ymd);
  if (!m) throw new Error(`YYYY-MM-DD 형식이 아닙니다: ${ymd}`);
  return new TZDate(Number(m[1]), Number(m[2]) - 1, Number(m[3]), KST);
}

export function toKstDate(value: string | Date | number): string {
  return format(kst(value), 'yyyy-MM-dd');
}

export function todayKst(now: Date | number = Date.now()): string {
  return toKstDate(now);
}

export function formatDateTime(value: string | Date | number, locale: DateLocale): string {
  const d = kst(value);
  return locale === 'ko'
    ? format(d, 'yyyy. M. d.(EEE) HH:mm', { locale: ko })
    : format(d, 'MMM d, yyyy, h:mm a', { locale: enUS });
}

export function formatDate(value: string | Date | number, locale: DateLocale): string {
  const d = kst(value);
  return locale === 'ko'
    ? format(d, 'yyyy. M. d.(EEE)', { locale: ko })
    : format(d, 'MMM d, yyyy', { locale: enUS });
}

export function formatCalendarDate(ymd: string, locale: DateLocale): string {
  const d = calendar(ymd);
  return locale === 'ko'
    ? format(d, 'yyyy. M. d.(EEE)', { locale: ko })
    : format(d, 'MMM d, yyyy', { locale: enUS });
}

export function formatCalendarTime(hm: string, locale: DateLocale): string {
  const m = HM.exec(hm);
  if (!m) throw new Error(`HH:MM 형식이 아닙니다: ${hm}`);
  const h = Number(m[1]);
  const min = m[2];
  if (locale === 'ko') return `${m[1]}:${min}`;
  const suffix = h < 12 ? 'AM' : 'PM';
  return `${h % 12 === 0 ? 12 : h % 12}:${min} ${suffix}`;
}

export function weekdayOf(ymd: string): number {
  return calendar(ymd).getDay();
}

export function isWithin(ymd: string, from: string | null, until: string | null): boolean {
  return (from === null || ymd >= from) && (until === null || ymd <= until);
}
