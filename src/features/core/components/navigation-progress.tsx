'use client';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/shared/lib/utils';

const GIVE_UP_MS = 15_000;

export function isInternalNavigation(e: MouseEvent): boolean {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return false;
  const a = (e.target as Element | null)?.closest?.('a');
  if (!a || !a.href || a.hasAttribute('download')) return false;
  if (a.target && a.target !== '_self') return false;
  const next = new URL(a.href, window.location.href);
  if (next.origin !== window.location.origin || next.pathname.startsWith('/api/')) return false;
  return next.pathname !== window.location.pathname || next.search !== window.location.search;
}

export function NavigationProgress() {
  const routeKey = `${usePathname()}?${useSearchParams().toString()}`;
  const routeRef = useRef(routeKey);
  const [startedOn, setStartedOn] = useState<string | null>(null);
  const loading = startedOn !== null && startedOn === routeKey;

  useEffect(() => {
    routeRef.current = routeKey;
  }, [routeKey]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onClick = (e: MouseEvent) => {
      if (!isInternalNavigation(e)) return;
      const from = routeRef.current;
      setStartedOn(from);
      clearTimeout(timer);
      timer = setTimeout(() => setStartedOn((s) => (s === from ? null : s)), GIVE_UP_MS);
    };
    document.addEventListener('click', onClick, true);
    return () => {
      document.removeEventListener('click', onClick, true);
      clearTimeout(timer);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      data-ui-key="navigation-progress"
      data-state={loading ? 'loading' : 'idle'}
      className={cn(
        'pointer-events-none fixed inset-x-0 top-0 z-[100] h-1 transition-opacity',
        loading ? 'opacity-100 delay-150 duration-200' : 'opacity-0 duration-300',
      )}
    >
      <div className="bg-primary h-full w-full motion-safe:animate-pulse" />
    </div>
  );
}
