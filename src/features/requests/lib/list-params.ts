import { PAGE_SIZE, REQUEST_STATUSES, type RequestStatus } from '@/shared/contracts/domain';
import type { ProjectAccess } from '@/shared/contracts/integration';
import type { RequestListFilters } from '../types';

export type SearchParams = Record<string, string | string[] | undefined>;

export const MAX_LIST_SIZE = PAGE_SIZE * 10;

export function firstParam(sp: SearchParams, key: string): string | undefined {
  const v = sp[key];
  return Array.isArray(v) ? v[0] : v;
}

export function parseListSize(value: string | undefined): number {
  const n = Number.parseInt(value ?? '', 10);
  if (!Number.isFinite(n) || n < PAGE_SIZE) return PAGE_SIZE;
  return Math.min(MAX_LIST_SIZE, Math.floor(n / PAGE_SIZE) * PAGE_SIZE);
}

export function parseRequestListParams(
  sp: SearchParams,
  as: ProjectAccess['as'],
): RequestListFilters {
  const q = (firstParam(sp, 'q') ?? '').trim().slice(0, 100);
  const s = firstParam(sp, 'status');
  const status = (REQUEST_STATUSES as readonly string[]).includes(s ?? '')
    ? (s as RequestStatus)
    : null;
  const archived = as === 'editor' && firstParam(sp, 'archived') === '1';
  return { q, status, archived, size: parseListSize(firstParam(sp, 'size')) };
}

export function requestListHref(
  base: string,
  current: RequestListFilters,
  patch: Partial<RequestListFilters>,
): string {
  const f = { ...current, ...patch };
  const s = new URLSearchParams();
  if (f.q) s.set('q', f.q);
  if (f.status) s.set('status', f.status);
  if (f.archived) s.set('archived', '1');
  if (f.size !== PAGE_SIZE) s.set('size', String(f.size));
  const qs = s.toString();
  return qs ? `${base}?${qs}` : base;
}

export function withQuery(base: string, params: Record<string, string | null | undefined>): string {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) s.set(k, v);
  const qs = s.toString();
  return qs ? `${base}${base.includes('?') ? '&' : '?'}${qs}` : base;
}

export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: string | null | undefined): value is string =>
  typeof value === 'string' && UUID.test(value);
