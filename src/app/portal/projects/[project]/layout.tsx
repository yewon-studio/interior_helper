import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { requireProjectAccess } from '@/features/core';
import { customerTitleVars } from '@/features/core/customer-style';
import { PortalProjectHeader } from '@/features/core/components/portal-project-header';
import { PortalPageCanvas } from '@/features/core/components/portal-page-canvas';
import { ProjectTabsNav } from '@/features/core/components/project-shell';
import { getProject, getProjectHeader } from '@/features/core/server/project-queries';
import { PORTAL_TABS } from '@/shared/contracts/screens';
import { routes } from '@/shared/contracts/routes';
import { CustomerPreviewBanner } from '@/features/core/components/customer-preview';

export default async function PortalProjectLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ project: string }>;
}) {
  const { project: projectId } = await params;
  const access = await requireProjectAccess(projectId, ['customer']);
  const [project, detail, t] = await Promise.all([
    getProjectHeader(projectId),
    getProject(projectId),
    getTranslations(),
  ]);
  if (!project || !detail) notFound();
  return (
    <div style={customerTitleVars(detail.titleFont, detail.titleWeight)}>
      <PortalPageCanvas tone={detail.pageTone} images={detail.pageImages} key={projectId}>
        {access.preview ? (
          <CustomerPreviewBanner projectId={projectId} isPublic={detail.isPublic} />
        ) : null}
        <PortalProjectHeader project={project} />
        <ProjectTabsNav
          variant="underline"
          tabs={PORTAL_TABS.map((tab) => ({
            key: tab,
            label: tab === 'requests' ? t('projects.tab.memos') : t(`projects.tab.${tab}`),
            href: routes.portal.project(projectId, tab),
          }))}
        />
        <div className="pt-2 md:pt-4">{children}</div>
      </PortalPageCanvas>
    </div>
  );
}
