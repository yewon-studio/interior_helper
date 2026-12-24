import type { ReactNode } from 'react';
import { getTranslations } from 'next-intl/server';
import { getAccessContext, requireCompanyStaff } from '@/features/core';
import { CompanyShell } from '@/features/core/components/company-shell';
import { getCreatePermission } from '@/features/core/server/create-permission-queries';
import { unreadCount } from '@/features/core/server/notification-queries';
import { listProjects } from '@/features/core/server/project-queries';
import { portfolioRoutes } from '@/features/portfolio/routes';
import { getPortfolioPublicState } from '@/features/portfolio/server/preview-queries';
import { countUnansweredRequests } from '@/features/requests/server/summary';
import type { MemberRole } from '@/shared/contracts/domain';
import { routes } from '@/shared/contracts/routes';

const SIDEBAR_PROJECTS = 8;

async function loadProjectNav(companyId: string, role: MemberRole, userId: string) {
  const [active, permission] = await Promise.all([
    listProjects(companyId, { status: 'active' }),
    getCreatePermission(companyId, role, userId),
  ]);
  return {
    projects: active.items.slice(0, SIDEBAR_PROJECTS).map((p) => ({ id: p.id, name: p.name })),
    canCreate: permission.allowed,
  };
}

export default async function PmLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ company: string }>;
}) {
  const { company } = await params;
  const staff = await requireCompanyStaff(company);
  const ctx = await getAccessContext();
  const { companyId, slug } = staff;
  const name = ctx.memberships.find((m) => m.companyId === companyId)?.name ?? slug;
  // 메뉴의 숫자와 프로젝트 목록은 기다리지 않고 화면 틀을 먼저 보낸다
  const unread = unreadCount('app', companyId);
  const unanswered = countUnansweredRequests(companyId);
  const projectNav = loadProjectNav(companyId, staff.role, ctx.userId);
  const [t, tp, portfolioPublic] = await Promise.all([
    getTranslations('common.nav'),
    getTranslations('portfolio.nav'),
    getPortfolioPublicState(companyId),
  ]);
  const homepageHref = portfolioPublic ? portfolioRoutes.home(slug) : portfolioRoutes.preview(slug);
  return (
    <CompanyShell
      sidebar={{
        slug,
        brand: name,
        displayName: ctx.displayName,
        canSwitchArea: ctx.areas.length > 1 || ctx.memberships.length > 1,
        unread,
        unanswered,
        projectNav,
        homepage: { href: homepageHref, isPublic: portfolioPublic },
      }}
      tabItems={[
        {
          key: 'dashboard',
          label: t('dashboard'),
          href: routes.app.home(slug),
          icon: 'dashboard',
          exact: true,
        },
        {
          key: 'projects',
          label: t('projects'),
          href: routes.app.projects(slug),
          icon: 'projects',
        },
        {
          key: 'notifications',
          label: t('notifications'),
          href: routes.app.notifications(slug),
          icon: 'notifications',
          badge: unread,
        },
        {
          key: 'more',
          label: t('more'),
          href: routes.app.settings(slug),
          icon: 'more',
          children: [
            { key: 'calendar', label: t('calendar'), href: routes.app.calendar(slug) },
            { key: 'clients', label: t('clients'), href: routes.app.clients(slug) },
            { key: 'history', label: t('history'), href: routes.app.history(slug) },
            { key: 'settings', label: t('settings'), href: routes.app.settings(slug) },
            {
              key: 'homepage',
              label: portfolioPublic ? tp('homepage') : tp('homepageNotPublic'),
              href: homepageHref,
              external: true,
            },
          ],
        },
      ]}
    >
      {children}
    </CompanyShell>
  );
}
