import 'server-only';
import type { AccessContext } from '@/shared/contracts/integration';
import { createServerSupabase } from '@/shared/lib/supabase/server';
import type { FieldSite } from '../lib/site';

export async function listFieldSites(ctx: AccessContext): Promise<FieldSite[]> {
  const ids = new Set(ctx.participations.filter((p) => p.role === 'field').map((p) => p.projectId));
  if (ids.size === 0) return [];
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('field_projects');
  if (error) throw new Error(`photos.fieldSites:${error.code ?? 'unknown'}`);
  return (data ?? [])
    .filter((p) => ids.has(p.id))
    .map((p) => ({ projectId: p.id, name: p.name, siteAddress: p.site_address }))
    .sort((a, b) => a.name.localeCompare(b.name, 'ko'));
}
