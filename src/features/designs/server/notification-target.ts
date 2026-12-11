import 'server-only';
import type { NotificationTargetResolver } from '@/shared/contracts/integration';
import { routes } from '@/shared/contracts/routes';
import { createServerSupabase } from '@/shared/lib/supabase/server';

export const resolveDesignTarget: NotificationTargetResolver = async (
  objectId,
  projectId,
  area,
  companySlug,
) => {
  if (area === 'field') return null;
  const supabase = await createServerSupabase();
  const { data } = await supabase
    .from('designs')
    .select('id, title')
    .eq('id', objectId)
    .eq('project_id', projectId)
    .maybeSingle();
  if (!data) return null;
  return area === 'app'
    ? {
        title: data.title,
        href: routes.app.design(companySlug, projectId, data.id),
        screenId: 'PM-14',
      }
    : { title: data.title, href: routes.portal.design(projectId, data.id), screenId: 'CL-14' };
};

export const notificationTarget = resolveDesignTarget;
