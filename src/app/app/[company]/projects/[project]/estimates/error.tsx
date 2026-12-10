'use client';
import { usePathname } from 'next/navigation';
import { RouteError } from '@/shared/ui/route-error';

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const detail = /\/estimates\/[^/]+\/?$/.test(usePathname() ?? '');
  return <RouteError error={error} reset={reset} screenId={detail ? 'PM-19' : 'PM-09'} />;
}
