'use client';
import { ErrorState } from '@/shared/ui/states';

export function RouteError({
  error,
  reset,
  screenId,
}: {
  error: Error & { digest?: string };
  reset: () => void;
  screenId?: string;
}) {
  return (
    <main data-screen-id={screenId} className="flex flex-col gap-6">
      <ErrorState errorRef={error.digest} onRetry={reset} />
    </main>
  );
}
