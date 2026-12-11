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
  const detail = /\/materials\/[^/]+\/?$/.test(usePathname() ?? '');
  return <RouteError error={error} reset={reset} screenId={detail ? 'PM-15' : 'PM-05'} />;
}
