import 'server-only';
import { createServerSupabase } from '@/shared/lib/supabase/server';
import { routes } from '@/shared/contracts/routes';
import type { NotificationTargetResolver } from '@/shared/contracts/integration';
import { findProjectAccess, loadProjectBrief } from '../server/access';

export const participantTarget: NotificationTargetResolver = async (objectId, projectId, area) => {
  const supabase = await createServerSupabase();
  const { data: row } = await supabase
    .from('project_participants')
    .select('role, project_id')
    .eq('id', objectId)
    .maybeSingle();
  if (!row || row.project_id !== projectId) return null;

  const as = row.role === 'pm' ? 'editor' : row.role;
  const access = await findProjectAccess(projectId, [as]);
  if (!access) return null;
  const project = await loadProjectBrief(projectId);
  if (!project) return null;

  if (access.as === 'editor' && area === 'app')
    return {
      title: project.name,
      href: routes.app.project(access.companySlug, projectId),
      screenId: 'PM-03',
    };
  if (access.as === 'customer')
    return { title: project.name, href: routes.portal.project(projectId), screenId: 'CL-03' };
  if (access.as === 'field')
    return { title: project.name, href: routes.field.photos(projectId), screenId: 'FW-01' };
  return null;
};
