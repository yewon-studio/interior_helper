import 'server-only';
import type {
  DocumentsProvider,
  ProjectAccess,
  SummaryItem,
  SummaryProvider,
} from '@/shared/contracts/integration';
import { routes } from '@/shared/contracts/routes';
import { createServerSupabase } from '@/shared/lib/supabase/server';

export function designHref(viewer: ProjectAccess, designId: string) {
  return viewer.as === 'editor'
    ? {
        href: routes.app.design(viewer.companySlug, viewer.projectId, designId),
        screenId: 'PM-14' as const,
      }
    : { href: routes.portal.design(viewer.projectId, designId), screenId: 'CL-14' as const };
}

async function firstPreviewByDesign(designIds: string[]): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (!designIds.length) return map;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('design_previews')
    .select('design_id, file_id, created_at')
    .in('design_id', designIds)
    .is('archived_at', null)
    .order('created_at', { ascending: true });
  if (error) throw new Error(`designs.summary.previews:${error.code}`);
  for (const p of data ?? []) if (!map.has(p.design_id)) map.set(p.design_id, p.file_id);
  return map;
}

export const designsSummary: SummaryProvider = {
  async recent(projectId, viewer, limit = 5): Promise<SummaryItem[]> {
    if (viewer.as === 'field') return [];
    const supabase = await createServerSupabase();
    let q = supabase
      .from('designs')
      .select('id, title, current_version, updated_at')
      .eq('project_id', projectId)
      .is('archived_at', null);
    if (viewer.as === 'customer') q = q.eq('is_public', true);
    const { data, error } = await q.order('updated_at', { ascending: false }).limit(limit);
    if (error) throw new Error(`designs.summary.recent:${error.code}`);
    const rows = data ?? [];
    const thumbs = await firstPreviewByDesign(rows.map((r) => r.id));
    return rows.map((d) => ({
      kind: 'designs',
      id: d.id,
      title: d.title,
      at: d.updated_at,
      subtitleKey: 'designs.summary.newVersion',
      subtitleValues: { no: d.current_version },
      ...designHref(viewer, d.id),
      thumbnailFileId: thumbs.get(d.id),
    }));
  },
};

export async function designDocuments(
  projectId: string,
  viewer: ProjectAccess,
): Promise<SummaryItem[]> {
  if (viewer.as === 'field') return [];
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('designs')
    .select('id, title, current_version, updated_at')
    .eq('project_id', projectId)
    .eq('is_public', true)
    .is('archived_at', null)
    .order('updated_at', { ascending: false });
  if (error) throw new Error(`designs.documents:${error.code}`);
  const rows = data ?? [];
  const thumbs = await firstPreviewByDesign(rows.map((r) => r.id));
  return rows.map((d) => ({
    kind: 'designs',
    id: d.id,
    title: d.title,
    at: d.updated_at,
    subtitleKey: 'designs.summary.newVersion',
    subtitleValues: { no: d.current_version },
    ...designHref(viewer, d.id),
    thumbnailFileId: thumbs.get(d.id),
  }));
}

export const summaryProvider = designsSummary;
export const documentsProvider: DocumentsProvider = { documents: designDocuments };
