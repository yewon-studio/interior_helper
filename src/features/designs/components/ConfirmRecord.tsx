import { getLocale, getTranslations } from 'next-intl/server';
import { formatDateTime } from '@/shared/lib/dates';
import type { ConfirmationRecord } from '@/features/designs/types';

export async function ConfirmRecord({
  records,
  showHistory,
}: {
  records: ConfirmationRecord[];
  showHistory: boolean;
}) {
  const t = await getTranslations('designs');
  const locale = (await getLocale()) === 'en' ? 'en' : 'ko';
  const visible = showHistory ? records : records.filter((r) => !r.invalidatedAt);
  if (visible.length === 0) return null;
  return (
    <section aria-label={t('record.title')} className="flex flex-col gap-2 text-sm">
      <h2 className="text-base font-semibold">{t('record.title')}</h2>
      <ul className="flex flex-col gap-1">
        {visible.map((r) => (
          <li
            key={r.id}
            data-key={r.id}
            className={r.invalidatedAt ? 'text-muted-foreground line-through' : ''}
          >
            {t('record.line', {
              name: r.confirmedByName ?? t('record.someone'),
              at: formatDateTime(r.confirmedAt, locale),
              revision: r.targetRevision,
            })}
            {r.invalidatedAt ? (
              <span className="ml-1 no-underline">
                ({t('record.invalidated', { reason: reasonLabel(r.invalidatedReason, t) })})
              </span>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

export async function confirmedLine(records: ConfirmationRecord[]): Promise<string | null> {
  const valid = records.find((r) => !r.invalidatedAt);
  if (!valid) return null;
  const t = await getTranslations('designs');
  const locale = (await getLocale()) === 'en' ? 'en' : 'ko';
  return t('record.line', {
    name: valid.confirmedByName ?? t('record.someone'),
    at: formatDateTime(valid.confirmedAt, locale),
    revision: valid.targetRevision,
  });
}

function reasonLabel(
  reason: string | null,
  t: Awaited<ReturnType<typeof getTranslations<'designs'>>>,
): string {
  if (!reason) return '';
  if (reason === 'core_changed') return t('record.reasonCoreChanged');
  if (reason === 'new_version') return t('record.reasonNewVersion');
  if (reason.startsWith('pm_request: ')) return t('record.reasonPm', { reason: reason.slice(12) });
  return reason;
}
