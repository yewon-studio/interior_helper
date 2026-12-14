import 'server-only';
import { logger } from '@/shared/lib/logger';
import { createServerSupabase } from '@/shared/lib/supabase/server';

export async function projectCovers(projectIds: string[]): Promise<Map<string, string>> {
  const covers = new Map<string, string>();
  if (projectIds.length === 0) return covers;
  const supabase = await createServerSupabase();
  const rows = await Promise.all(
    projectIds.map(async (id) => {
      const { data, error } = await supabase
        .from('photos')
        .select('file_id, thumb_file_id')
        .eq('project_id', id)
        .is('archived_at', null)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) logger.warn('projects.covers.failed', { projectId: id, dbCode: error.code });
      return [id, data ? (data.thumb_file_id ?? data.file_id) : null] as const;
    }),
  );
  for (const [id, file] of rows) if (file) covers.set(id, file);
  return covers;
}
