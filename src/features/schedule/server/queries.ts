import 'server-only';
import type { AccessContext } from '@/shared/contracts/integration';
import { todayKst } from '@/shared/lib/dates';
import { createServerSupabase } from '@/shared/lib/supabase/server';
import { weekDays } from '../lib/calendar';
import type { RelatedType, ScheduleProgress } from '../schema';
import type { ScheduleEvent } from '../types';

const COLUMNS =
  'id, project_id, title, description, start_date, start_time, end_date, end_time, is_public, progress, related_type, related_id, archived_at, version, created_at';

interface EventRow {
  id: string;
  project_id: string;
  title: string;
  description: string;
  start_date: string;
  start_time: string | null;
  end_date: string | null;
  end_time: string | null;
  is_public: boolean;
  progress: string;
  related_type: string | null;
  related_id: string | null;
  archived_at: string | null;
  version: number;
  created_at: string;
}

const hm = (v: string | null) => (v ? v.slice(0, 5) : null);

function toEvent(r: EventRow): ScheduleEvent {
  return {
    id: r.id,
    projectId: r.project_id,
    title: r.title,
    description: r.description,
    startDate: r.start_date,
    startTime: hm(r.start_time),
    endDate: r.end_date,
    endTime: hm(r.end_time),
    isPublic: r.is_public,
    progress: r.progress as ScheduleProgress,
    relatedType: (r.related_type as RelatedType | null) ?? null,
    relatedId: r.related_id,
    archived: r.archived_at !== null,
    version: r.version,
    createdAt: r.created_at,
  };
}

export interface EventQueryOptions {
  archived: boolean;
  publicOnly: boolean;
}

export async function listEventsInRange(
  projectIds: string[],
  from: string,
  to: string,
  opts: EventQueryOptions,
): Promise<ScheduleEvent[]> {
  if (projectIds.length === 0) return [];
  const supabase = await createServerSupabase();
  let query = supabase
    .from('schedule_events')
    .select(COLUMNS)
    .in('project_id', projectIds)
    .lte('start_date', to)
    .or(`end_date.gte.${from},and(end_date.is.null,start_date.gte.${from})`);
  if (opts.publicOnly) query = query.eq('is_public', true);
  query = opts.archived ? query.not('archived_at', 'is', null) : query.is('archived_at', null);
  const { data, error } = await query
    .order('start_date', { ascending: true })
    .order('start_time', { ascending: true, nullsFirst: true })
    .limit(1000);
  if (error) throw new Error(`schedule.range:${error.code ?? 'unknown'}`);
  return ((data ?? []) as EventRow[]).map(toEvent);
}

export async function listProjectEvents(
  projectId: string,
  opts: EventQueryOptions,
): Promise<ScheduleEvent[]> {
  const supabase = await createServerSupabase();
  let query = supabase.from('schedule_events').select(COLUMNS).eq('project_id', projectId);
  if (opts.publicOnly) query = query.eq('is_public', true);
  query = opts.archived ? query.not('archived_at', 'is', null) : query.is('archived_at', null);
  const { data, error } = await query
    .order('start_date', { ascending: true })
    .order('start_time', { ascending: true, nullsFirst: true })
    .limit(500);
  if (error) throw new Error(`schedule.project:${error.code ?? 'unknown'}`);
  return ((data ?? []) as EventRow[]).map(toEvent);
}

export async function getScheduleEvent(
  projectId: string,
  eventId: string,
): Promise<ScheduleEvent | null> {
  const supabase = await createServerSupabase();
  const { data } = await supabase
    .from('schedule_events')
    .select(COLUMNS)
    .eq('id', eventId)
    .eq('project_id', projectId)
    .maybeSingle();
  return data ? toEvent(data as EventRow) : null;
}

export async function getProjectPeriod(
  projectId: string,
): Promise<{ name: string; startDate: string | null; endDate: string | null } | null> {
  const supabase = await createServerSupabase();
  const { data } = await supabase
    .from('projects')
    .select('name, start_date, end_date')
    .eq('id', projectId)
    .maybeSingle();
  return data ? { name: data.name, startDate: data.start_date, endDate: data.end_date } : null;
}

export async function listEditableProjects(
  ctx: AccessContext,
  companyId: string,
): Promise<{ id: string; name: string }[]> {
  const member = ctx.memberships.find((m) => m.companyId === companyId);
  if (!member) return [];
  const supabase = await createServerSupabase();
  let query = supabase
    .from('projects')
    .select('id, name')
    .eq('company_id', companyId)
    .is('archived_at', null);
  if (member.role === 'pm') {
    const ids = ctx.participations
      .filter((p) => p.role === 'pm' && p.companyId === companyId)
      .map((p) => p.projectId);
    if (ids.length === 0) return [];
    query = query.in('id', ids);
  }
  const { data } = await query.order('name', { ascending: true }).limit(500);
  return (data ?? []).map((p) => ({ id: p.id, name: p.name }));
}

export async function countEventsThisWeek(
  ctx: AccessContext,
  companyId: string,
  today: string = todayKst(),
): Promise<number | null> {
  try {
    const projects = await listEditableProjects(ctx, companyId);
    const week = weekDays(today);
    const events = await listEventsInRange(
      projects.map((p) => p.id),
      week[0]!,
      week[6]!,
      { archived: false, publicOnly: false },
    );
    return events.length;
  } catch {
    return null;
  }
}
