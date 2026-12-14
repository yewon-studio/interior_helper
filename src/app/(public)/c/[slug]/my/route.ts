import type { NextRequest } from 'next/server';
import { normalizeSlug } from '@/features/core/server/access';
import {
  loadPortfolioViewer,
  portfolioDestination,
} from '@/features/portfolio/server/viewer-queries';
import { routes } from '@/shared/contracts/routes';
import { redirectPath } from '@/shared/lib/redirect';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const slug = normalizeSlug((await params).slug);
  if (!slug) return redirectPath(routes.landing());
  const viewer = await loadPortfolioViewer(slug);
  return redirectPath(await portfolioDestination(viewer, slug), 303);
}
