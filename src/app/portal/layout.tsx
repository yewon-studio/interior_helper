import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { getAccessContext } from '@/features/core';
import { PortalShell } from '@/features/core/components/portal-shell';
import { unreadCount } from '@/features/core/server/notification-queries';
import { previewProjectId } from '@/features/core/server/customer-preview';
import { getCompanyBasics, getProject } from '@/features/core/server/project-queries';
import { portfolioRoutes } from '@/features/portfolio/routes';
import { getPublicPortfolio } from '@/features/portfolio/server/public-queries';
import { routes } from '@/shared/contracts/routes';

export default async function PortalLayout({ children }: { children: ReactNode }) {
  const ctx = await getAccessContext();
  const preview = ctx.areas.includes('portal') ? null : await previewProjectId();
  if (!ctx.areas.includes('portal') && !preview) notFound();
  const companyIds = preview
    ? [(await getProject(preview))?.companyId].filter((x): x is string => !!x)
    : [...new Set(ctx.participations.filter((p) => p.role === 'customer').map((p) => p.companyId))];
  const [unread, t, company] = await Promise.all([
    preview ? Promise.resolve(0) : unreadCount('portal'),
    getTranslations('common'),
    companyIds.length === 1 && companyIds[0]
      ? getCompanyBasics(companyIds[0])
      : Promise.resolve(null),
  ]);
  const home = preview ? routes.portal.project(preview, 'home') : routes.portal.projects();
  const publicSite = company && !preview ? await getPublicPortfolio(company.slug) : null;
  return (
    <PortalShell
      brand={company?.name ?? t('appName')}
      brandHref={publicSite && company ? portfolioRoutes.home(company.slug) : home}
      projectsHref={home}
      notificationsHref={routes.portal.notifications()}
      unread={unread}
      displayName={ctx.displayName}
      canSwitchArea={ctx.areas.length > 1}
    >
      {children}
    </PortalShell>
  );
}
