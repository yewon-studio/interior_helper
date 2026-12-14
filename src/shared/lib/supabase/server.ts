import 'server-only';
import { cookies, headers } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import type { Database } from '@/shared/contracts/database.types';

const fetchWithTimeout: typeof fetch = (input, init) =>
  fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(10_000) });

export const CUSTOMER_PREVIEW_COOKIE = 'is_customer_preview';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function customerPreviewTarget(
  cookieValue: string | undefined,
  pathname: string | null,
  isAction: boolean,
): string | null {
  if (!cookieValue || !UUID.test(cookieValue) || isAction || !pathname) return null;
  const prefix = `/portal/projects/${cookieValue}`;
  return pathname === prefix ||
    pathname.startsWith(`${prefix}/`) ||
    pathname.startsWith(`${prefix}?`)
    ? cookieValue
    : null;
}

export async function createServerSupabase() {
  const cookieStore = await cookies();
  const h = await headers();
  const preview = customerPreviewTarget(
    cookieStore.get(CUSTOMER_PREVIEW_COOKIE)?.value,
    h.get('x-pathname'),
    h.has('next-action'),
  );
  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: {
        fetch: fetchWithTimeout,
        ...(preview ? { headers: { 'x-customer-preview': preview } } : {}),
      },
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Server Component 렌더 중에는 쿠키를 쓸 수 없다(세션 갱신은 proxy.ts 에서 처리)
          }
        },
      },
    },
  );
}
