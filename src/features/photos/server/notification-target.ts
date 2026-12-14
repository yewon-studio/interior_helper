import 'server-only';
import type { NotificationTargetResolver } from '@/shared/contracts/integration';
import { routes } from '@/shared/contracts/routes';
import { createServerSupabase } from '@/shared/lib/supabase/server';
import { photoLabel } from '../lib/label';

export const notificationTargetResolver: NotificationTargetResolver = async (
  objectId,
  projectId,
  area,
  companySlug,
) => {
  const supabase = await createServerSupabase();
  let query = supabase
    .from('photos')
    .select('id, description, captured_on, created_at, is_public, archived_at')
    .eq('id', objectId)
    .eq('project_id', projectId);
  if (area !== 'app') query = query.is('archived_at', null);
  if (area === 'portal') query = query.eq('is_public', true);
  const { data } = await query.maybeSingle();
  if (!data) return null;
  if (area !== 'app' && data.archived_at) return null;
  if (area === 'portal' && !data.is_public) return null;
  const title = photoLabel(data);
  if (area === 'app') {
    return { title, href: routes.app.photo(companySlug, projectId, data.id), screenId: 'PM-17' };
  }
  if (area === 'portal') {
    return { title, href: routes.portal.photo(projectId, data.id), screenId: 'CL-17' };
  }
  return { title, href: routes.field.photo(data.id, projectId), screenId: 'FW-02' };
};

export default notificationTargetResolver;

export const notificationTarget = notificationTargetResolver;
