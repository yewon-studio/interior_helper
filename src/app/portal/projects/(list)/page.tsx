import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { getAccessContext } from '@/features/core';
import { listPortalProjects } from '@/features/core/server/project-queries';
import { routes } from '@/shared/contracts/routes';
import { ButtonLink } from '@/shared/ui/button-link';
import { PageHeader } from '@/shared/ui/page-parts';
import { EmptyState, ErrorState } from '@/shared/ui/states';

export default async function MyProjectsPage() {
  const ctx = await getAccessContext();
  const ids = [
    ...new Set(ctx.participations.filter((p) => p.role === 'customer').map((p) => p.projectId)),
  ];
  const groups = await listPortalProjects(ids);
  const latest = groups?.[0]?.projects[0];
  if (latest) redirect(routes.portal.project(latest.id, 'home'));

  const t = await getTranslations();
  return (
    <main data-screen-id="CL-01" className="flex flex-col gap-6">
      <PageHeader title={t('projects.screen.myProjects')} />
      {groups === null ? (
        <ErrorState
          action={
            <ButtonLink
              href={routes.portal.projects()}
              data-ui-key="my-projects-retry"
              variant="outline"
            >
              {t('common.action.retry')}
            </ButtonLink>
          }
        />
      ) : (
        <EmptyState title={t('projects.myProjects.empty')} />
      )}
    </main>
  );
}
