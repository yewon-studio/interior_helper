import { useLocale, useTranslations } from 'next-intl';
import { FileText, MessageSquareReply, PencilLine, type LucideIcon } from 'lucide-react';
import { formatDateTime, type DateLocale } from '@/shared/lib/dates';
import { cn } from '@/shared/lib/utils';
import { ToneBadge, type Tone } from '@/shared/ui/tone-badge';
import type { RequestThreadEntry, RequestThreadKind } from '../types';

const KIND: Record<RequestThreadKind, { tone: Tone; icon: LucideIcon }> = {
  original: { tone: 'brand', icon: FileText },
  correction: { tone: 'attention', icon: PencilLine },
  reply: { tone: 'neutral', icon: MessageSquareReply },
};

export type ThreadPerspective = 'editor' | 'customer';

export function RequestThread({
  entries,
  perspective = 'editor',
  compact = false,
}: {
  entries: RequestThreadEntry[];
  perspective?: ThreadPerspective;
  compact?: boolean;
}) {
  const t = useTranslations('requests');
  const locale = useLocale() as DateLocale;
  return (
    <ol aria-label={t('thread.label')} className={cn('flex flex-col', compact ? 'gap-2' : 'gap-3')}>
      {entries.map((e) => {
        const k = KIND[e.kind];
        const fallback = e.kind === 'reply' ? t('author.staff') : t('author.unknown');
        const mine = perspective === 'editor' ? e.kind === 'reply' : e.kind !== 'reply';
        return (
          <li
            key={`${e.kind}-${e.id}`}
            data-key={e.id}
            data-kind={e.kind}
            data-side={mine ? 'mine' : 'theirs'}
            className={cn('flex', mine ? 'justify-end' : 'justify-start')}
          >
            <div
              className={cn(
                'flex max-w-[88%] min-w-0 flex-col gap-1.5 rounded-2xl border',
                compact ? 'px-3 py-2' : 'px-4 py-3',
                mine ? 'bg-primary/10 border-primary/30 rounded-br-sm' : 'bg-card rounded-bl-sm',
              )}
            >
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <ToneBadge tone={k.tone} icon={k.icon} size="sm">
                  {t(`thread.${e.kind}`)}
                </ToneBadge>
                <span className="text-meta font-medium">{e.authorName ?? fallback}</span>
                <time
                  dateTime={e.createdAt}
                  className="text-muted-foreground text-meta"
                  data-numeric
                >
                  {formatDateTime(e.createdAt, locale)}
                </time>
              </div>
              <p
                className={cn(
                  'leading-relaxed break-words whitespace-pre-wrap',
                  compact ? 'text-sm' : e.kind === 'original' ? 'text-base' : 'text-sm',
                )}
              >
                {e.body}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
