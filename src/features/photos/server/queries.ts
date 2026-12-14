import 'server-only';
import { logger } from '@/shared/lib/logger';
import { createServerSupabase } from '@/shared/lib/supabase/server';
import type { ProjectAccess } from '@/shared/contracts/integration';
import type { PhotoItem, PhotoListFilters } from '../types';

type Supabase = Awaited<ReturnType<typeof createServerSupabase>>;

const COLUMNS =
  'id, project_id, file_id, thumb_file_id, phase, captured_on, description, is_public, uploaded_by, uploader_role, created_at, archived_at, version';

interface PhotoRow {
  id: string;
  project_id: string;
  file_id: string;
  thumb_file_id: string | null;
  phase: PhotoItem['phase'];
  captured_on: string | null;
  description: string;
  is_public: boolean;
  uploaded_by: string;
  uploader_role: string;
  created_at: string;
  archived_at: string | null;
  version: number;
}

async function profileNames(supabase: Supabase, ids: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return new Map();
  const { data } = await supabase.from('profiles').select('id, display_name').in('id', unique);
  return new Map((data ?? []).map((p) => [p.id, p.display_name]));
}

function toItem(r: PhotoRow, names: Map<string, string>): PhotoItem {
  return {
    id: r.id,
    projectId: r.project_id,
    fileId: r.file_id,
    thumbFileId: r.thumb_file_id,
    phase: r.phase,
    capturedOn: r.captured_on,
    description: r.description,
    isPublic: r.is_public,
    uploaderId: r.uploaded_by,
    uploaderRole: r.uploader_role === 'field' ? 'field' : 'staff',
    uploaderName: names.get(r.uploaded_by) ?? null,
    createdAt: r.created_at,
    archived: r.archived_at !== null,
    version: r.version,
  };
}

export async function listPhotos(
  projectId: string,
  viewer: ProjectAccess,
  f: PhotoListFilters,
): Promise<{ items: PhotoItem[]; hasMore: boolean }> {
  const supabase = await createServerSupabase();
  let query = supabase.from('photos').select(COLUMNS).eq('project_id', projectId);
  if (viewer.as === 'customer') query = query.eq('is_public', true);
  query = f.archived ? query.not('archived_at', 'is', null) : query.is('archived_at', null);
  if (f.phase) query = query.eq('phase', f.phase);
  if (f.from) query = query.gte('captured_on', f.from);
  if (f.to) query = query.lte('captured_on', f.to);
  if (f.uploader) query = query.eq('uploaded_by', f.uploader);
  const { data, error } = await query
    .order('captured_on', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(f.size + 1);
  if (error) throw new Error(`photos.list:${error.code ?? 'unknown'}`);
  const rows = (data ?? []) as PhotoRow[];
  const page = rows.slice(0, f.size);
  const names = await profileNames(
    supabase,
    page.map((r) => r.uploaded_by),
  );
  return { items: page.map((r) => toItem(r, names)), hasMore: rows.length > f.size };
}

const UPLOADER_SCAN_LIMIT = 1000;

export async function listPhotoUploaders(
  projectId: string,
  viewer: ProjectAccess,
  opts: { archived: boolean },
): Promise<{ items: { id: string; name: string | null }[]; truncated: boolean }> {
  const supabase = await createServerSupabase();
  let query = supabase.from('photos').select('uploaded_by').eq('project_id', projectId);
  if (viewer.as === 'customer') query = query.eq('is_public', true);
  query = opts.archived ? query.not('archived_at', 'is', null) : query.is('archived_at', null);
  const { data } = await query.order('created_at', { ascending: false }).limit(UPLOADER_SCAN_LIMIT);
  const rows = data ?? [];
  const truncated = rows.length >= UPLOADER_SCAN_LIMIT;
  if (truncated) logger.warn('photos.uploaders.truncated', { projectId });
  const ids = [...new Set(rows.map((r) => r.uploaded_by))];
  const names = await profileNames(supabase, ids);
  const items = ids
    .map((id) => ({ id, name: names.get(id) ?? null }))
    .sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '', 'ko'));
  return { items, truncated };
}

export async function getPhoto(
  projectId: string,
  photoId: string,
  viewer: ProjectAccess,
): Promise<PhotoItem | null> {
  const supabase = await createServerSupabase();
  let query = supabase.from('photos').select(COLUMNS).eq('id', photoId).eq('project_id', projectId);
  if (viewer.as === 'customer') query = query.eq('is_public', true);
  const { data } = await query.maybeSingle();
  if (!data) return null;
  const row = data as PhotoRow;
  if (viewer.as === 'customer' && !row.is_public) return null;
  const names = await profileNames(supabase, [row.uploaded_by]);
  return toItem(row, names);
}

export async function countPhotoComments(
  photoIds: string[],
  viewer: ProjectAccess,
  userId: string,
): Promise<Record<string, number>> {
  if (viewer.as === 'field' || photoIds.length === 0) return {};
  const supabase = await createServerSupabase();
  let query = supabase
    .from('photo_comments')
    .select('photo_id')
    .eq('project_id', viewer.projectId)
    .in('photo_id', photoIds);
  if (viewer.as !== 'editor') query = query.eq('thread_owner', userId);
  const { data, error } = await query.limit(5000);
  if (error) {
    logger.warn('photos.comments.count_failed', { dbCode: error.code });
    return {};
  }
  const counts: Record<string, number> = {};
  for (const r of data ?? []) counts[r.photo_id] = (counts[r.photo_id] ?? 0) + 1;
  return counts;
}

export interface PhotoCommentThread {
  ownerId: string;
  ownerName: string | null;
  comments: {
    id: string;
    body: string;
    authorId: string;
    authorName: string | null;
    byOwner: boolean;
    createdAt: string;
  }[];
}

export async function listPhotoComments(
  photoId: string,
  viewer: ProjectAccess,
  userId: string,
): Promise<PhotoCommentThread[]> {
  if (viewer.as === 'field') return [];
  const supabase = await createServerSupabase();
  let query = supabase
    .from('photo_comments')
    .select('id, body, author_id, thread_owner, created_at')
    .eq('photo_id', photoId)
    .eq('project_id', viewer.projectId);
  if (viewer.as !== 'editor') query = query.eq('thread_owner', userId);
  const { data, error } = await query
    .order('created_at', { ascending: true })
    .order('id', { ascending: true })
    .limit(200);
  if (error) {
    logger.warn('photos.comments.list_failed', { dbCode: error.code, objectId: photoId });
    throw new Error(`photos.comments:${error.code ?? 'unknown'}`);
  }
  const rows = data ?? [];
  const names = await profileNames(supabase, [
    ...rows.map((r) => r.author_id),
    ...rows.map((r) => r.thread_owner),
  ]);
  const threads = new Map<string, PhotoCommentThread>();
  for (const r of rows) {
    const t = threads.get(r.thread_owner) ?? {
      ownerId: r.thread_owner,
      ownerName: names.get(r.thread_owner) ?? null,
      comments: [],
    };
    t.comments.push({
      id: r.id,
      body: r.body,
      authorId: r.author_id,
      authorName: names.get(r.author_id) ?? null,
      byOwner: r.author_id === r.thread_owner,
      createdAt: r.created_at,
    });
    threads.set(r.thread_owner, t);
  }
  return [...threads.values()];
}
