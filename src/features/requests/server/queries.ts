import 'server-only';
import { createServerSupabase } from '@/shared/lib/supabase/server';
import type { ProjectAccess } from '@/shared/contracts/integration';
import { buildRequestThread } from '../lib/thread';
import { escapeLike } from '../lib/list-params';
import type { RequestTargetType } from '../schema';
import type {
  RequestDetail,
  RequestListFilters,
  RequestListItem,
  RequestTarget,
  RequestThreadEntry,
} from '../types';

type Supabase = Awaited<ReturnType<typeof createServerSupabase>>;

async function profileNames(supabase: Supabase, ids: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return new Map();
  const { data } = await supabase.from('profiles').select('id, display_name').in('id', unique);
  return new Map((data ?? []).map((p) => [p.id, p.display_name]));
}

const latest = (values: string[]) => values.reduce((a, b) => (b > a ? b : a));

interface TargetRow {
  target_type: string | null;
  target_id: string | null;
}

export async function targetsOf(
  supabase: Supabase,
  rows: TargetRow[],
): Promise<(RequestTarget | null)[]> {
  const ids = (type: RequestTargetType) => [
    ...new Set(rows.filter((r) => r.target_type === type && r.target_id).map((r) => r.target_id!)),
  ];
  const designIds = ids('designs');
  const materialIds = ids('materials');
  const [designs, materials] = await Promise.all([
    designIds.length
      ? supabase.from('designs').select('id, title').in('id', designIds)
      : Promise.resolve({ data: [] as { id: string; title: string }[] }),
    materialIds.length
      ? supabase.from('materials').select('id, name').in('id', materialIds)
      : Promise.resolve({ data: [] as { id: string; name: string }[] }),
  ]);
  const label = new Map<string, string>([
    ...(designs.data ?? []).map((d) => [d.id, d.title] as [string, string]),
    ...(materials.data ?? []).map((m) => [m.id, m.name] as [string, string]),
  ]);
  return rows.map((r) =>
    r.target_type && r.target_id
      ? {
          type: r.target_type as RequestTargetType,
          id: r.target_id,
          label: label.get(r.target_id) ?? null,
        }
      : null,
  );
}

export async function listRequests(
  projectId: string,
  viewer: ProjectAccess,
  f: RequestListFilters,
  userId: string,
): Promise<{ items: RequestListItem[]; hasMore: boolean }> {
  const supabase = await createServerSupabase();
  let query = supabase
    .from('requests')
    .select(
      'id, title, status, author_id, created_at, updated_at, archived_at, target_type, target_id, request_replies(created_at), request_corrections(created_at)',
    )
    .eq('project_id', projectId);
  if (viewer.as !== 'editor') query = query.eq('author_id', userId);
  query = f.archived ? query.not('archived_at', 'is', null) : query.is('archived_at', null);
  if (f.status) query = query.eq('status', f.status);
  if (f.q) query = query.ilike('title', `%${escapeLike(f.q)}%`);
  const { data, error } = await query
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(f.size + 1);
  if (error) throw new Error(`requests.list:${error.code ?? 'unknown'}`);

  const rows = data ?? [];
  const page = rows.slice(0, f.size);
  const [names, targets] = await Promise.all([
    profileNames(
      supabase,
      page.map((r) => r.author_id),
    ),
    targetsOf(supabase, page),
  ]);
  const items = page.map<RequestListItem>((r, i) => ({
    id: r.id,
    title: r.title,
    status: r.status,
    authorId: r.author_id,
    authorName: names.get(r.author_id) ?? null,
    createdAt: r.created_at,
    lastActivityAt: latest([
      r.created_at,
      r.updated_at,
      ...r.request_replies.map((x) => x.created_at),
      ...r.request_corrections.map((x) => x.created_at),
    ]),
    hasReply: r.request_replies.length > 0,
    archived: r.archived_at !== null,
    target: targets[i] ?? null,
  }));
  return { items, hasMore: rows.length > f.size };
}

export async function getRequestDetail(
  projectId: string,
  requestId: string,
  viewer: ProjectAccess,
  userId: string,
): Promise<RequestDetail | null> {
  const supabase = await createServerSupabase();
  let query = supabase
    .from('requests')
    .select(
      'id, project_id, title, body, status, version, author_id, created_at, archived_at, target_type, target_id',
    )
    .eq('id', requestId)
    .eq('project_id', projectId);
  if (viewer.as !== 'editor') query = query.eq('author_id', userId);
  const { data: r } = await query.maybeSingle();
  if (!r) return null;
  if (viewer.as !== 'editor' && r.author_id !== userId) return null;
  const [corrections, replies] = await Promise.all([
    supabase
      .from('request_corrections')
      .select('id, body, author_id, created_at')
      .eq('request_id', requestId)
      .order('created_at', { ascending: true }),
    supabase
      .from('request_replies')
      .select('id, body, author_id, created_at')
      .eq('request_id', requestId)
      .order('created_at', { ascending: true }),
  ]);
  const map = (x: { id: string; body: string; author_id: string; created_at: string }) => ({
    id: x.id,
    body: x.body,
    authorId: x.author_id,
    createdAt: x.created_at,
  });
  const cs = (corrections.data ?? []).map(map);
  const rs = (replies.data ?? []).map(map);
  const [names, [target]] = await Promise.all([
    profileNames(supabase, [
      r.author_id,
      ...cs.map((c) => c.authorId),
      ...rs.map((c) => c.authorId),
    ]),
    targetsOf(supabase, [r]),
  ]);
  return {
    id: r.id,
    projectId: r.project_id,
    title: r.title,
    status: r.status,
    version: r.version,
    authorId: r.author_id,
    authorName: names.get(r.author_id) ?? null,
    createdAt: r.created_at,
    archivedAt: r.archived_at,
    target: target ?? null,
    entries: buildRequestThread(
      { id: r.id, body: r.body, authorId: r.author_id, createdAt: r.created_at },
      cs,
      rs,
      names,
    ),
  };
}

export async function countItemMemos(
  projectId: string,
  viewer: ProjectAccess,
  userId: string,
  targetType: RequestTargetType,
): Promise<Record<string, number>> {
  if (viewer.as === 'field') return {};
  const supabase = await createServerSupabase();
  let query = supabase
    .from('requests')
    .select('target_id')
    .eq('project_id', projectId)
    .eq('target_type', targetType)
    .is('archived_at', null);
  if (viewer.as !== 'editor') query = query.eq('author_id', userId);
  const { data, error } = await query.limit(1000);
  if (error) throw new Error(`requests.item_memo_counts:${error.code ?? 'unknown'}`);
  const counts: Record<string, number> = {};
  for (const r of data ?? []) {
    if (r.target_id) counts[r.target_id] = (counts[r.target_id] ?? 0) + 1;
  }
  return counts;
}

export interface ItemMemo {
  id: string;
  status: RequestDetail['status'];
  authorId: string;
  createdAt: string;
  entries: RequestThreadEntry[];
}

export async function listItemMemos(
  projectId: string,
  viewer: ProjectAccess,
  userId: string,
  targetType: RequestTargetType,
  targetId: string,
): Promise<ItemMemo[]> {
  if (viewer.as === 'field') return [];
  const supabase = await createServerSupabase();
  let query = supabase
    .from('requests')
    .select('id, body, status, author_id, created_at')
    .eq('project_id', projectId)
    .eq('target_type', targetType)
    .eq('target_id', targetId)
    .is('archived_at', null);
  if (viewer.as !== 'editor') query = query.eq('author_id', userId);
  const { data, error } = await query
    .order('created_at', { ascending: true })
    .order('id', { ascending: true })
    .limit(50);
  if (error) throw new Error(`requests.item_memos:${error.code ?? 'unknown'}`);
  const rows = data ?? [];
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const [corrections, replies] = await Promise.all([
    supabase
      .from('request_corrections')
      .select('id, request_id, body, author_id, created_at')
      .in('request_id', ids)
      .order('created_at', { ascending: true }),
    supabase
      .from('request_replies')
      .select('id, request_id, body, author_id, created_at')
      .in('request_id', ids)
      .order('created_at', { ascending: true }),
  ]);
  type Entry = {
    id: string;
    request_id: string;
    body: string;
    author_id: string;
    created_at: string;
  };
  const raw = (x: Entry) => ({
    id: x.id,
    body: x.body,
    authorId: x.author_id,
    createdAt: x.created_at,
  });
  const cs = (corrections.data ?? []) as Entry[];
  const rs = (replies.data ?? []) as Entry[];
  const names = await profileNames(supabase, [
    ...rows.map((r) => r.author_id),
    ...cs.map((c) => c.author_id),
    ...rs.map((c) => c.author_id),
  ]);
  return rows.map((r) => ({
    id: r.id,
    status: r.status,
    authorId: r.author_id,
    createdAt: r.created_at,
    entries: buildRequestThread(
      { id: r.id, body: r.body, authorId: r.author_id, createdAt: r.created_at },
      cs.filter((c) => c.request_id === r.id).map(raw),
      rs.filter((c) => c.request_id === r.id).map(raw),
      names,
    ),
  }));
}

export interface MemoConversationItem extends ItemMemo {
  target: RequestTarget | null;
}

export async function listMemoConversation(
  projectId: string,
  viewer: ProjectAccess,
  userId: string,
  limit = 50,
): Promise<{ items: MemoConversationItem[]; hasMore: boolean }> {
  if (viewer.as === 'field') return { items: [], hasMore: false };
  const supabase = await createServerSupabase();
  let query = supabase
    .from('requests')
    .select('id, body, status, author_id, created_at, target_type, target_id')
    .eq('project_id', projectId)
    .is('archived_at', null);
  if (viewer.as !== 'editor') query = query.eq('author_id', userId);
  const { data, error } = await query
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(limit + 1);
  if (error) throw new Error(`requests.conversation:${error.code ?? 'unknown'}`);
  const rows = (data ?? []).slice(0, limit).reverse();
  if (rows.length === 0) return { items: [], hasMore: false };
  const ids = rows.map((r) => r.id);
  const [corrections, replies, targets] = await Promise.all([
    supabase
      .from('request_corrections')
      .select('id, request_id, body, author_id, created_at')
      .in('request_id', ids)
      .order('created_at', { ascending: true }),
    supabase
      .from('request_replies')
      .select('id, request_id, body, author_id, created_at')
      .in('request_id', ids)
      .order('created_at', { ascending: true }),
    targetsOf(supabase, rows),
  ]);
  type Entry = {
    id: string;
    request_id: string;
    body: string;
    author_id: string;
    created_at: string;
  };
  const raw = (x: Entry) => ({
    id: x.id,
    body: x.body,
    authorId: x.author_id,
    createdAt: x.created_at,
  });
  const cs = (corrections.data ?? []) as Entry[];
  const rs = (replies.data ?? []) as Entry[];
  const names = await profileNames(supabase, [
    ...rows.map((r) => r.author_id),
    ...cs.map((c) => c.author_id),
    ...rs.map((c) => c.author_id),
  ]);
  return {
    hasMore: (data ?? []).length > limit,
    items: rows.map((r, i) => ({
      id: r.id,
      status: r.status,
      authorId: r.author_id,
      createdAt: r.created_at,
      target: targets[i] ?? null,
      entries: buildRequestThread(
        { id: r.id, body: r.body, authorId: r.author_id, createdAt: r.created_at },
        cs.filter((c) => c.request_id === r.id).map(raw),
        rs.filter((c) => c.request_id === r.id).map(raw),
        names,
      ),
    })),
  };
}

export async function listMemoTargets(
  projectId: string,
): Promise<{ type: RequestTargetType; id: string; label: string }[]> {
  const supabase = await createServerSupabase();
  const [designs, materials] = await Promise.all([
    supabase
      .from('designs')
      .select('id, title')
      .eq('project_id', projectId)
      .eq('is_public', true)
      .is('archived_at', null)
      .order('updated_at', { ascending: false })
      .limit(50),
    supabase
      .from('materials')
      .select('id, name')
      .eq('project_id', projectId)
      .eq('is_public', true)
      .is('archived_at', null)
      .order('updated_at', { ascending: false })
      .limit(50),
  ]);
  return [
    ...(designs.data ?? []).map((d) => ({ type: 'designs' as const, id: d.id, label: d.title })),
    ...(materials.data ?? []).map((m) => ({ type: 'materials' as const, id: m.id, label: m.name })),
  ];
}
