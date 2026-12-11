import type { ReactNode } from 'react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { getAccessContext } from '@/features/core';
import type { ProjectAccess } from '@/shared/contracts/integration';
import { routes } from '@/shared/contracts/routes';
import { EmptyState } from '@/shared/ui/states';
import { listItemMemos } from '../server/queries';
import type { RequestTargetType } from '../schema';
import { ChatComposer } from './ChatComposer';
import { MemoChat } from './MemoChat';
import { MemoComposer } from './MemoComposer';
import { MemoLayout } from './MemoLayout';
import { RequestStatusBadge } from './RequestStatusBadge';
import { RequestThread } from './RequestThread';

export async function ItemMemoSection({
  viewer,
  targetType,
  targetId,
  canMemo,
  children,
}: {
  viewer: ProjectAccess;
  targetType: RequestTargetType;
  targetId: string;
  canMemo: boolean;
  children: ReactNode;
}) {
  if (viewer.as === 'field') return <>{children}</>;
  const t = await getTranslations('requests');
  const ctx = await getAccessContext();
  const memos = await listItemMemos(viewer.projectId, viewer, ctx.userId, targetType, targetId);
  const editor = viewer.as === 'editor';
  const detailHref = (id: string) =>
    editor
      ? routes.app.request(viewer.companySlug, viewer.projectId, id)
      : routes.portal.request(viewer.projectId, id);

  if (!editor) {
    const chat = (
      <div className="flex flex-col gap-4" data-ui-key="item-memo-list">
        {memos.length === 0 ? (
          <p className="text-muted-foreground py-4 text-sm">
            {viewer.preview ? t('memo.emptyPreview') : t('memo.emptyCustomer')}
          </p>
        ) : (
          <MemoChat memos={memos} memoHref={detailHref} compact />
        )}
        {canMemo && !viewer.preview ? (
          <div className="bg-card sticky bottom-0 border-t pt-3">
            <ChatComposer
              projectId={viewer.projectId}
              fixedTarget={{ type: targetType, id: targetId }}
              chips
            />
          </div>
        ) : null}
      </div>
    );
    return (
      <MemoLayout panel={chat} count={memos.length}>
        {children}
      </MemoLayout>
    );
  }

  const panel = (
    <div className="flex flex-col gap-4" data-ui-key="item-memo-list">
      {memos.length === 0 ? (
        <EmptyState
          title={
            editor
              ? t('memo.emptyEditor')
              : viewer.preview
                ? t('memo.emptyPreview')
                : t('memo.emptyCustomer')
          }
          className="py-4"
        />
      ) : (
        memos.map((m) => (
          <section
            key={m.id}
            data-key={m.id}
            className="flex flex-col gap-2 border-b pb-4 last:border-0"
          >
            <div className="flex items-center justify-between gap-2">
              <RequestStatusBadge status={m.status} />
              <Link
                href={detailHref(m.id)}
                className="text-meta text-muted-foreground underline-offset-2 hover:underline"
                data-ui-key="item-memo-detail"
              >
                {t('memo.openThread')}
              </Link>
            </div>
            <RequestThread
              entries={m.entries}
              perspective={editor ? 'editor' : 'customer'}
              compact
            />
            {editor && m.status !== 'resolved' ? (
              <MemoComposer kind="reply" projectId={viewer.projectId} requestId={m.id} />
            ) : null}
          </section>
        ))
      )}
      {!editor && canMemo && !viewer.preview ? (
        <MemoComposer
          kind="memo"
          projectId={viewer.projectId}
          targetType={targetType}
          targetId={targetId}
        />
      ) : null}
    </div>
  );

  return (
    <MemoLayout panel={panel} count={memos.length}>
      {children}
    </MemoLayout>
  );
}
