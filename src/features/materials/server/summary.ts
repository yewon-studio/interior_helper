import 'server-only';
import type { ProjectAccess, SummaryItem, SummaryProvider } from '@/shared/contracts/integration';
import { routes } from '@/shared/contracts/routes';
import { createServerSupabase } from '@/shared/lib/supabase/server';

export function materialHref(viewer: ProjectAccess, id: string) {
  return viewer.as === 'editor'
    ? {
        href: routes.app.material(viewer.companySlug, viewer.projectId, id),
        screenId: 'PM-15' as const,
      }
    : { href: routes.portal.material(viewer.projectId, id), screenId: 'CL-15' as const };
}

export const materialsSummary: SummaryProvider = {
  async recent(projectId, viewer, limit = 5): Promise<SummaryItem[]> {
    if (viewer.as === 'field') return [];
    const supabase = await createServerSupabase();
    let q = supabase
      .from('materials')
      .select('id, name, updated_at, image_file_id')
      .eq('project_id', projectId)
      .is('archived_at', null);
    if (viewer.as === 'customer') q = q.eq('is_public', true);
    const { data, error } = await q.order('updated_at', { ascending: false }).limit(limit);
    if (error) throw new Error(`materials.summary.recent:${error.code}`);
    return (data ?? []).map((m) => ({
      kind: 'materials',
      id: m.id,
      title: m.name,
      at: m.updated_at,
      subtitleKey: 'materials.summary.updated',
      ...materialHref(viewer, m.id),
      thumbnailFileId: m.image_file_id ?? undefined,
    }));
  },
};

export const summaryProvider = materialsSummary;
