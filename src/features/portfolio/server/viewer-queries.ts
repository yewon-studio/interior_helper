import 'server-only';
import { createServerSupabase } from '@/shared/lib/supabase/server';
import { logger } from '@/shared/lib/logger';
import { loadAccessContext } from '@/features/core/server/access';
import { parseViewer, viewerDestination, type PortfolioViewer } from '../lib/viewer';

export async function loadPortfolioViewer(slug: string): Promise<PortfolioViewer> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('portfolio_viewer', { p_slug: slug });
  if (error) {
    logger.warn('portfolio.viewer.failed', { dbCode: error.code });
    return { role: 'guest' };
  }
  return parseViewer(data);
}

export async function portfolioDestination(viewer: PortfolioViewer, slug: string): Promise<string> {
  if (viewer.role !== 'none') return viewerDestination(viewer, slug);
  const ctx = await loadAccessContext();
  return viewerDestination(viewer, slug, (ctx?.areas.length ?? 0) > 0);
}
