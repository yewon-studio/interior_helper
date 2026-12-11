import { withQuery } from '@/features/core/url';
import { routes } from '@/shared/contracts/routes';

export type PortfolioViewer =
  | { role: 'guest' }
  | { role: 'none' }
  | { role: 'staff' }
  | { role: 'customer'; projectIds: string[] };

export function parseViewer(raw: unknown): PortfolioViewer {
  if (!raw || typeof raw !== 'object') return { role: 'guest' };
  const r = raw as { role?: unknown; projects?: unknown };
  if (r.role === 'staff') return { role: 'staff' };
  if (r.role === 'none') return { role: 'none' };
  if (r.role === 'customer' && Array.isArray(r.projects)) {
    const projectIds = r.projects
      .map((p) => (p && typeof p === 'object' ? (p as { id?: unknown }).id : null))
      .filter((id): id is string => typeof id === 'string' && id.length > 0);
    if (projectIds.length) return { role: 'customer', projectIds };
  }
  return { role: 'guest' };
}

export type ViewerLabel = 'login' | 'myHome' | 'manage' | 'workspace';

export function viewerLabelKey(v: PortfolioViewer): ViewerLabel {
  if (v.role === 'staff') return 'manage';
  if (v.role === 'customer') return 'myHome';
  if (v.role === 'none') return 'workspace';
  return 'login';
}

export function viewerDestination(v: PortfolioViewer, slug: string, hasOwnArea = false): string {
  switch (v.role) {
    case 'guest':
      return routes.login(routes.portfolio.my(slug));
    case 'staff':
      return routes.app.home(slug);
    case 'customer':
      return routes.portal.project(v.projectIds[0]!, 'home');
    case 'none':
      if (hasOwnArea) return routes.selectArea();
      return withQuery(routes.portfolio.home(slug), { my: 'none' });
  }
}
