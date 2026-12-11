import 'server-only';
import type { NotificationTargetResolver } from '@/shared/contracts/integration';
import { routes } from '@/shared/contracts/routes';
import { createServerSupabase } from '@/shared/lib/supabase/server';

export const notificationTargetResolver: NotificationTargetResolver = async (
  objectId,
  projectId,
  area,
  companySlug,
) => {
  const supabase = await createServerSupabase();
  if (area === 'field') {
    const { data } = await supabase.rpc('field_schedule', { p_project: projectId });
    const event = data?.find((e) => e.id === objectId);
    return event
      ? {
          title: event.title,
          href: routes.field.site(projectId, 'schedule'),
          screenId: 'FW-04',
        }
      : null;
  }
  const { data } = await supabase
    .from('schedule_events')
    .select('id, title, is_public')
    .eq('id', objectId)
    .eq('project_id', projectId)
    .maybeSingle();
  if (!data) return null;
  if (area === 'portal' && !data.is_public) return null;
  return area === 'app'
    ? {
        title: data.title,
        href: routes.app.scheduleEvent(companySlug, projectId, data.id),
        screenId: 'PM-18',
      }
    : {
        title: data.title,
        href: routes.portal.scheduleEvent(projectId, data.id),
        screenId: 'CL-18',
      };
};

export default notificationTargetResolver;

export const notificationTarget = notificationTargetResolver;
