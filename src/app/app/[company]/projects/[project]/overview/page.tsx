import { notFound } from 'next/navigation';
import { Eye, Pencil } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { requireProjectAccess } from '@/features/core';
import { HomeEditor } from '@/features/core/components/home-editor';
import { PageCanvas } from '@/features/core/components/page-canvas';
import { CustomerHome } from '@/features/core/components/customer-home';
import { OverviewBlocks, Panel } from '@/features/core/components/summary-blocks';
import { loadProjectSummaries } from '@/features/core/server/overview-queries';
import { getProject } from '@/features/core/server/project-queries';
import { withQuery } from '@/features/core/url';
import { customerTitleVars } from '@/features/core/customer-style';
import { brandFontClass } from '@/features/portfolio/font';
import { routes } from '@/shared/contracts/routes';
import { ButtonLink } from '@/shared/ui/button-link';

export default async function OverviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ company: string; project: string }>;
  searchParams: Promise<{ mode?: string }>;
}) {
  const { project: projectId } = await params;
  const sp = await searchParams;
  const access = await requireProjectAccess(projectId, ['editor']);
  const project = await getProject(projectId);
  if (!project) notFound();
  const t = await getTranslations('projects');
  const here = routes.app.project(access.companySlug, projectId, 'overview');
  const editing = sp.mode === 'edit';

  const staffView = await loadProjectSummaries(projectId, access);

  return (
    <main data-screen-id="PM-03" className="flex flex-col gap-5">
      <Panel title={t('field.currentPhase')}>
        <p className="text-base font-medium">{project.currentPhase || t('overview.phaseEmpty')}</p>
      </Panel>

      <OverviewBlocks recent={staffView.recent} schedule={staffView.schedule} />

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">
            {editing ? t('home.editTitle') : t('home.preview')}
          </h2>
          {editing ? null : (
            <ButtonLink
              href={withQuery(here, { mode: 'edit' })}
              data-ui-key="home-edit-open"
              variant="outline"
            >
              <Pencil aria-hidden />
              {t('home.editTitle')}
            </ButtonLink>
          )}
        </div>
        {editing ? (
          <div className={brandFontClass}>
            <HomeEditor
              projectId={project.id}
              version={project.version}
              homeMessage={project.homeMessage}
              homeSections={project.homeSections}
              homeTheme={project.homeTheme}
              pageImages={project.pageImages}
              pageTone={project.pageTone}
              titleFont={project.titleFont}
              titleWeight={project.titleWeight}
              doneHref={here}
            />
          </div>
        ) : (
          <div className="rounded-lg border border-dashed p-3">
            <p className="text-muted-foreground text-meta mb-3 flex items-center gap-1.5">
              <Eye aria-hidden className="size-4" />
              {t('home.previewNotice')}
              {!project.isPublic ? ` ${t('home.privateProjectNotice')}` : ''}
            </p>
            <PageCanvas
              tone={project.pageTone}
              imageFileId={project.pageImages.home}
              variant="contained"
            >
              <div
                className={brandFontClass}
                style={customerTitleVars(project.titleFont, project.titleWeight)}
              >
                <CustomerHome
                  project={project}
                  access={{ ...access, as: 'customer', canConfirm: false, preview: true }}
                />
              </div>
            </PageCanvas>
          </div>
        )}
      </section>
    </main>
  );
}
