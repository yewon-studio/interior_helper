import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { requireCompanyStaff, requireProjectAccess } from '@/features/core';
import { ProjectHeader } from '@/features/core/components/project-header';
import { ProjectSwitcher, ProjectTabsNav } from '@/features/core/components/project-shell';
import { VisibilityBadge } from '@/features/core/components/project-badges';
import { CustomerPreviewButton } from '@/features/core/components/customer-preview';
import { getProject, listSwitcherProjects } from '@/features/core/server/project-queries';
import { PROJECT_TABS } from '@/shared/contracts/screens';
import { routes } from '@/shared/contracts/routes';
import { StatusBadge } from '@/shared/ui/status-badge';

export default async function ProjectLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ company: string; project: string }>;
}) {
  const { company, project: projectId } = await params;
  const staff = await requireCompanyStaff(company);
  const access = await requireProjectAccess(projectId, ['editor']);
  if (access.companyId !== staff.companyId) notFound();
  const slug = access.companySlug;
  const [project, switcher, t] = await Promise.all([
    getProject(projectId),
    listSwitcherProjects(staff.companyId),
    getTranslations(),
  ]);
  if (!project) notFound();

  return (
    <div className="flex flex-col gap-5" key={projectId}>
      <ProjectHeader
        project={project}
        breadcrumbs={[
          { label: t('projects.screen.list'), href: routes.app.projects(slug) },
          { label: project.name },
        ]}
        extraBadges={
          <>
            <VisibilityBadge isPublic={project.isPublic} />
            {project.archivedAt ? (
              <StatusBadge status="private" label={t('common.filter.archived')} />
            ) : null}
          </>
        }
        switcher={
          <div className="flex flex-wrap items-center gap-2">
            <CustomerPreviewButton companySlug={slug} projectId={projectId} />
            <ProjectSwitcher
              current={projectId}
              currentName={project.name}
              currentArchived={Boolean(project.archivedAt)}
              options={switcher.map((p) => ({
                id: p.id,
                name: p.name,
                href: routes.app.project(slug, p.id),
              }))}
            />
          </div>
        }
      />
      <ProjectTabsNav
        tabs={PROJECT_TABS.map((tab) => ({
          key: tab,
          label: t(`projects.tab.${tab}`),
          href: routes.app.project(slug, projectId, tab),
        }))}
      />
      {children}
    </div>
  );
}
