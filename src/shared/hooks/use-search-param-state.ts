'use client';
import { useCallback } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

export function useSearchParamState(
  key: string,
  { history = 'replace' }: { history?: 'replace' | 'push' } = {},
): [string | null, (value: string | null) => void] {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const value = params.get(key);
  const set = useCallback(
    (next: string | null) => {
      const copy = new URLSearchParams(params.toString());
      if (next === null || next === '') copy.delete(key);
      else copy.set(key, next);
      const qs = copy.toString();
      const href = qs ? `${pathname}?${qs}` : pathname;
      if (history === 'push') router.push(href, { scroll: false });
      else router.replace(href, { scroll: false });
    },
    [history, key, params, pathname, router],
  );
  return [value, set];
}
