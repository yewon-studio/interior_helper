import { getLocale, getTranslations } from 'next-intl/server';
import { getAccessContext, requireProjectAccess } from '@/features/core';
import { formatDateTime, type DateLocale } from '@/shared/lib/dates';
import { cn } from '@/shared/lib/utils';
import { Section } from '@/shared/ui/section';
import { listPhotoComments } from '../server/queries';
import { PhotoCommentForm } from './PhotoCommentForm';

export async function PhotoComments({
  projectId,
  photoId,
  isPublic,
  archived,
}: {
  projectId: string;
  photoId: string;
  isPublic: boolean;
  archived: boolean;
}) {
  const viewer = await requireProjectAccess(projectId, ['editor', 'customer', 'field']);
  if (viewer.as === 'field') return null;
  const t = await getTranslations('photos');
  const locale = ((await getLocale()) === 'en' ? 'en' : 'ko') as DateLocale;
  const ctx = await getAccessContext();
  const threads = await listPhotoComments(photoId, viewer, ctx.userId);
  const editor = viewer.as === 'editor';
  const open = isPublic && !archived && !viewer.preview;

  return (
    <Section title={t('comments.title')} as="h3" variant="card">
      <div className="flex flex-col gap-4" data-ui-key="photo-comments">
        {editor && !isPublic ? (
          <p className="text-muted-foreground text-meta">{t('comments.privateHint')}</p>
        ) : null}
        {threads.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            {editor
              ? t('comments.emptyEditor')
              : viewer.preview
                ? t('comments.emptyPreview')
                : t('comments.emptyCustomer')}
          </p>
        ) : (
          threads.map((th) => (
            <section
              key={th.ownerId}
              data-key={th.ownerId}
              className="flex flex-col gap-2 border-b pb-3 last:border-0"
              aria-label={
                editor ? t('comments.threadOf', { name: th.ownerName ?? '—' }) : undefined
              }
            >
              {editor ? <p className="text-meta font-medium">{th.ownerName ?? '—'}</p> : null}
              <ol className="flex flex-col gap-2">
                {th.comments.map((c) => {
                  const mine = editor ? !c.byOwner : c.byOwner;
                  return (
                    <li
                      key={c.id}
                      data-key={c.id}
                      data-side={mine ? 'mine' : 'theirs'}
                      className={cn('flex', mine ? 'justify-end' : 'justify-start')}
                    >
                      <div
                        className={cn(
                          'flex max-w-[88%] flex-col gap-1 rounded-2xl border px-3 py-2',
                          mine
                            ? 'bg-primary/10 border-primary/30 rounded-br-sm'
                            : 'bg-card rounded-bl-sm',
                        )}
                      >
                        <span className="text-meta text-muted-foreground">
                          {c.byOwner ? (c.authorName ?? '—') : t('comments.designer')} ·{' '}
                          <time dateTime={c.createdAt} data-numeric>
                            {formatDateTime(c.createdAt, locale)}
                          </time>
                        </span>
                        <p className="text-sm break-words whitespace-pre-wrap">{c.body}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
              {editor && open ? (
                <PhotoCommentForm
                  projectId={projectId}
                  photoId={photoId}
                  threadOwner={th.ownerId}
                />
              ) : null}
            </section>
          ))
        )}
        {!editor && open ? <PhotoCommentForm projectId={projectId} photoId={photoId} /> : null}
      </div>
    </Section>
  );
}
