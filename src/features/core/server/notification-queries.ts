import 'server-only';
import { cache } from 'react';
import { createServerSupabase } from '@/shared/lib/supabase/server';
import { PAGE_SIZE } from '@/shared/contracts/domain';
import { logger } from '@/shared/lib/logger';
import { resolverFor } from '../notifications/targets';
import { decodeCursor, encodeCursor } from './list-utils';
import { loadAccessContext } from './access';
import type { NotificationItem } from '../types';

export type Area = 'app' | 'portal' | 'field';

const PM_TYPES = new Set([
  'item_confirmed',
  'request_created',
  'request_corrected',
  'photo_uploaded',
  'photo_commented',
]);
const CUSTOMER_TYPES = new Set([
  'item_published',
  'reconfirm_requested',
  'request_replied',
  'request_status_changed',
  'photo_published',
  'schedule_changed',
  'photo_comment_replied',
]);

export function areaOfNotification(type: string, fallback: Area): Area {
  if (fallback === 'field') return 'field';
  if (PM_TYPES.has(type)) return 'app';
  if (CUSTOMER_TYPES.has(type)) return 'portal';
  return fallback;
}

const AREA_TYPES: Record<Area, readonly string[]> = {
  app: [...PM_TYPES, 'assignment_changed'],
  portal: [...CUSTOMER_TYPES, 'assignment_changed'],
  field: ['assignment_changed', 'schedule_changed'],
};

export function typesForArea(area: Area): string[] {
  return [...AREA_TYPES[area]];
}

export function isTypeInArea(type: string, area: Area): boolean {
  return Object.hasOwn(AREA_TYPES, area) && AREA_TYPES[area].includes(type);
}

function companyFilter(
  ctx: { memberships: { slug: string; companyId: string }[] },
  area: Area,
  slug: string | undefined,
): { companyId?: string } | null {
  if (area !== 'app' || !slug) return {};
  const s = decodeURIComponent(slug).toLowerCase();
  const m = ctx.memberships.find((x) => x.slug.toLowerCase() === s);
  return m ? { companyId: m.companyId } : null;
}

export const unreadCount = cache(async (area: Area, companyId?: string): Promise<number> => {
  const ctx = await loadAccessContext();
  if (!ctx) return 0;
  const supabase = await createServerSupabase();
  let q = supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('recipient_id', ctx.userId)
    .in('type', typesForArea(area))
    .is('read_at', null);
  if (area === 'app' && companyId) q = q.eq('company_id', companyId);
  const { count, error } = await q;
  if (error) logger.warn('notifications.unread.failed', { userId: ctx.userId, dbCode: error.code });
  return count ?? 0;
});

async function mapLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i] as T);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

export const RESOLVE_CONCURRENCY = 4;

async function projectNames(area: Area, ids: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids)];
  if (!unique.length) return new Map();
  const supabase = await createServerSupabase();
  if (area === 'field') {
    const { data, error } = await supabase.rpc('field_projects');
    if (error) logger.warn('notifications.project_names.failed', { dbCode: error.code });
    const wanted = new Set(unique);
    return new Map((data ?? []).filter((p) => wanted.has(p.id)).map((p) => [p.id, p.name]));
  }
  const { data, error } = await supabase.from('projects').select('id, name').in('id', unique);
  if (error) logger.warn('notifications.project_names.failed', { dbCode: error.code });
  return new Map((data ?? []).map((p) => [p.id, p.name]));
}

export async function listNotifications(
  area: Area,
  cursor?: string,
  slug?: string,
): Promise<{ items: NotificationItem[]; nextCursor: string | null; error: boolean }> {
  const ctx = await loadAccessContext();
  if (!ctx) return { items: [], nextCursor: null, error: true };
  const scope = companyFilter(ctx, area, slug);
  if (!scope) return { items: [], nextCursor: null, error: false };
  const supabase = await createServerSupabase();
  let q = supabase
    .from('notifications')
    .select('id, type, object_type, object_id, project_id, company_id, created_at, read_at')
    .eq('recipient_id', ctx.userId)
    .in('type', typesForArea(area));
  if (scope.companyId) q = q.eq('company_id', scope.companyId);
  const cur = decodeCursor(cursor);
  if (cur) q = q.or(`created_at.lt.${cur.at},and(created_at.eq.${cur.at},id.lt.${cur.id})`);
  const { data, error } = await q
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(PAGE_SIZE + 1);
  if (error) {
    logger.warn('notifications.list.failed', { userId: ctx.userId, dbCode: error.code });
    return { items: [], nextCursor: null, error: true };
  }
  const page = data.slice(0, PAGE_SIZE);
  const names = await projectNames(
    area,
    page.flatMap((n) => (n.project_id ? [n.project_id] : [])),
  );

  const items = await mapLimit(page, RESOLVE_CONCURRENCY, async (n): Promise<NotificationItem> => {
    const slugOf = ctx.memberships.find((m) => m.companyId === n.company_id)?.slug ?? '';
    const resolver = resolverFor(n.object_type);
    let targetTitle: string | null = null;
    if (resolver && n.project_id) {
      try {
        const target = await resolver(
          n.object_id,
          n.project_id,
          areaOfNotification(n.type, area),
          slugOf,
        );
        targetTitle = target?.title ?? null;
      } catch (e) {
        logger.warn('notifications.resolve.failed', {
          objectId: n.object_id,
          code: e instanceof Error ? e.name : 'unknown',
        });
      }
    }
    return {
      id: n.id,
      type: n.type,
      objectType: n.object_type,
      createdAt: n.created_at,
      readAt: n.read_at,
      projectName: targetTitle !== null && n.project_id ? (names.get(n.project_id) ?? null) : null,
      targetTitle,
    };
  });
  const last = page.at(-1);
  return {
    items,
    nextCursor: data.length > PAGE_SIZE && last ? encodeCursor(last.created_at, last.id) : null,
    error: false,
  };
}
