import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { requireProjectAccess } from '@/features/core';
import { ScheduleDetailView } from '@/features/schedule/components/ScheduleDetailView';
import { getProjectPeriod, getScheduleEvent } from '@/features/schedule/server/queries';
import { isUuid } from '@/features/requests/lib/list-params';
import { resolveRelatedLink } from '@/features/schedule/server/related';
import { routes } from '@/shared/contracts/routes';

type Props = { params: Promise<{ project: string; eventId: string }> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('schedule');
  return { title: t('screen.detail') };
}

export default async function PortalScheduleDetailPage({ params }: Props) {
  const { project, eventId } = await params;
  const access = await requireProjectAccess(project, ['customer']);
  if (!isUuid(eventId)) notFound();
  const event = await getScheduleEvent(project, eventId);
  if (!event || !event.isPublic || event.archived) notFound();
  const [period, link] = await Promise.all([
    getProjectPeriod(project),
    resolveRelatedLink(event, 'portal', access.companySlug),
  ]);

  return (
    <main data-screen-id="CL-18" className="flex flex-col gap-6">
      <ScheduleDetailView
        event={event}
        listHref={routes.portal.project(project, 'schedule')}
        project={{ name: period?.name ?? '', href: routes.portal.project(project) }}
        related={link ?? (event.relatedType ? 'unavailable' : null)}
        showVisibility={false}
      />
    </main>
  );
}
