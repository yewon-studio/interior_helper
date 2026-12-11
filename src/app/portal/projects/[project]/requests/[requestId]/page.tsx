import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { getAccessContext, requireProjectAccess } from '@/features/core';
import { RequestDetailHeader } from '@/features/requests/components/RequestDetailHeader';
import { RequestEntryForm } from '@/features/requests/components/RequestEntryForm';
import { RequestThread } from '@/features/requests/components/RequestThread';
import { isUuid } from '@/features/requests/lib/list-params';
import { getRequestDetail } from '@/features/requests/server/queries';
import { routes } from '@/shared/contracts/routes';
import { Notice } from '@/shared/ui/notice';
import { Section } from '@/shared/ui/section';

type Props = { params: Promise<{ project: string; requestId: string }> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('requests');
  return { title: t('screen.detail') };
}

export default async function PortalRequestDetailPage({ params }: Props) {
  const { project, requestId } = await params;
  const access = await requireProjectAccess(project, ['customer']);
  if (!isUuid(requestId)) notFound();
  const ctx = await getAccessContext();
  const detail = await getRequestDetail(project, requestId, access, ctx.userId);
  if (!detail) notFound();
  const t = await getTranslations();
  const hasReply = detail.entries.some((e) => e.kind === 'reply');

  return (
    <main data-screen-id="CL-16" className="flex flex-col gap-6">
      <RequestDetailHeader detail={detail} listHref={routes.portal.project(project, 'requests')} />
      <Section
        title={t('requests.thread.label')}
        as="h3"
        meta={t('common.list.count', { count: detail.entries.length })}
      >
        <RequestThread entries={detail.entries} perspective="customer" />
        {!hasReply ? (
          <p className="text-muted-foreground text-sm">{t('requests.detail.noReplies')}</p>
        ) : null}
        {detail.archivedAt ? (
          <Notice tone="neutral">{t('requests.detail.archivedNoCorrection')}</Notice>
        ) : access.preview ? null : (
          <div className="bg-card rounded-lg border p-4">
            <RequestEntryForm kind="correction" projectId={project} requestId={requestId} />
          </div>
        )}
      </Section>
    </main>
  );
}
