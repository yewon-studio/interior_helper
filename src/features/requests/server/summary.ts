import 'server-only';
import { getAccessContext } from '@/features/core';
import type { SummaryItem, SummaryProvider } from '@/shared/contracts/integration';
import { routes } from '@/shared/contracts/routes';
import { createServerSupabase } from '@/shared/lib/supabase/server';
import { isUnanswered } from '../lib/memo';
import { targetsOf } from './queries';

export const summaryProvider: SummaryProvider = {
  async recent(projectId, viewer, limit = 5) {
    if (viewer.as === 'field') return [];
    const supabase = await createServerSupabase();
    let query = supabase
      .from('requests')
      .select('id, title, status, updated_at, target_type, target_id')
      .eq('project_id', projectId)
      .is('archived_at', null);
    if (viewer.as === 'customer') {
      const ctx = await getAccessContext();
      query = query.eq('author_id', ctx.userId);
    }
    const { data } = await query.order('updated_at', { ascending: false }).limit(limit);
    const rows = data ?? [];
    const targets = rows.length ? await targetsOf(supabase, rows) : [];
    return rows.map<SummaryItem>((r, i) => {
      const target = targets[i];
      const values: Record<string, string> = target?.label
        ? { type: target.type, label: target.label, status: r.status }
        : { status: r.status };
      return {
        kind: 'requests',
        id: r.id,
        title: r.title,
        at: r.updated_at,
        subtitleKey: target?.label
          ? 'requests.summary.statusWithTarget'
          : 'requests.summary.status',
        subtitleValues: values,
        screenId: viewer.as === 'editor' ? 'PM-16' : 'CL-16',
        href:
          viewer.as === 'editor'
            ? routes.app.request(viewer.companySlug, projectId, r.id)
            : routes.portal.request(projectId, r.id),
      };
    });
  },
};

export async function countUnansweredRequests(companyId: string): Promise<number | null> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('requests')
    .select('id, created_at, request_replies(created_at), request_corrections(created_at)')
    .eq('company_id', companyId)
    .is('archived_at', null)
    .neq('status', 'resolved')
    .limit(1000);
  if (error) return null;
  return (data ?? []).filter(isUnanswered).length;
}

export default summaryProvider;
