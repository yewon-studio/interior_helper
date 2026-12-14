import 'server-only';
import { headers } from 'next/headers';

type Bucket = { hits: number[]; limit: number; windowMs: number };

const store = new Map<string, Bucket>();
export const MAX_KEYS = 10_000;

export interface RateLimitResult {
  ok: boolean;
  retryAfterSec: number;
}

export function hitRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now: number = Date.now(),
): RateLimitResult {
  const since = now - windowMs;
  const bucket = store.get(key) ?? { hits: [], limit, windowMs };
  bucket.limit = limit;
  bucket.windowMs = windowMs;
  bucket.hits = bucket.hits.filter((t) => t > since);
  if (bucket.hits.length >= limit) {
    const oldest = bucket.hits[0] ?? now;
    store.set(key, bucket);
    return { ok: false, retryAfterSec: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)) };
  }
  bucket.hits.push(now);
  if (!store.has(key) && store.size >= MAX_KEYS && !evictOne(now)) {
    return { ok: true, retryAfterSec: 0 };
  }
  store.set(key, bucket);
  return { ok: true, retryAfterSec: 0 };
}

function evictOne(now: number): boolean {
  for (const [k, b] of store) {
    if (!isBlocked(b, now)) {
      store.delete(k);
      return true;
    }
  }
  return false;
}

function isBlocked(b: Bucket, now: number): boolean {
  const live = b.hits.filter((t) => t > now - b.windowMs).length;
  return live >= b.limit;
}

export function resetRateLimits() {
  store.clear();
}

export function rateLimitKeyCount() {
  return store.size;
}

export function trustedProxyHops(raw: string | undefined = process.env.TRUSTED_PROXY_HOPS): number {
  const n = Number.parseInt(raw ?? '', 10);
  return Number.isInteger(n) && n >= 1 && n <= 10 ? n : 1;
}

export function pickForwardedIp(forwarded: string | null | undefined, hops: number): string | null {
  if (!forwarded) return null;
  const parts = forwarded
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (!parts.length) return null;
  return parts[Math.max(0, parts.length - hops)] ?? null;
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  const picked = pickForwardedIp(h.get('x-forwarded-for'), trustedProxyHops());
  return picked || h.get('x-real-ip') || 'unknown';
}
