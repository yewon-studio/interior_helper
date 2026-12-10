import { useLocale } from 'next-intl';
import {
  formatCalendarDate,
  formatDate,
  formatDateTime,
  type DateLocale,
} from '@/shared/lib/dates';

type Props = { value: string; kind?: 'datetime' | 'date' } | { value: string; kind: 'calendar' };

export function DateText({ value, kind = 'datetime' }: Props) {
  const locale = (useLocale() === 'en' ? 'en' : 'ko') as DateLocale;
  const text =
    kind === 'calendar'
      ? formatCalendarDate(value, locale)
      : kind === 'date'
        ? formatDate(value, locale)
        : formatDateTime(value, locale);
  return <time dateTime={value}>{text}</time>;
}

export function PeriodText({
  from,
  until,
  emptyLabel,
}: {
  from: string | null;
  until: string | null;
  emptyLabel: string;
}) {
  if (!from && !until) return <span>{emptyLabel}</span>;
  return (
    <span className="tabular-nums">
      {from ? <DateText value={from} kind="calendar" /> : '…'}
      {' ~ '}
      {until ? <DateText value={until} kind="calendar" /> : '…'}
    </span>
  );
}
