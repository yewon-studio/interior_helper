import 'server-only';
import { getAccessContext } from '@/features/core';
import type { NotificationTargetResolver } from '@/shared/contracts/integration';
import { routes } from '@/shared/contracts/routes';
import { createServerSupabase } from '@/shared/lib/supabase/server';

export const notificationTargetResolver: NotificationTargetResolver = async (
  objectId,
  projectId,
  area,
  companySlug,
) => {
  if (area === 'field') return null;
  const supabase = await createServerSupabase();
  let query = supabase
    .from('requests')
    .select('id, title, author_id')
    .eq('id', objectId)
    .eq('project_id', projectId);
  let userId: string | null = null;
  if (area === 'portal') {
    userId = (await getAccessContext()).userId;
    query = query.eq('author_id', userId);
  }
  const { data } = await query.maybeSingle();
  if (!data) return null;
  if (userId !== null && data.author_id !== userId) return null;
  return area === 'app'
    ? {
        title: data.title,
        href: routes.app.request(companySlug, projectId, data.id),
        screenId: 'PM-16',
      }
    : { title: data.title, href: routes.portal.request(projectId, data.id), screenId: 'CL-16' };
};

export default notificationTargetResolver;

export const notificationTarget = notificationTargetResolver;
