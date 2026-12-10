import { routes } from '@/shared/contracts/routes';
import { cn } from '@/shared/lib/utils';

export function PhotoImage({
  fileId,
  alt,
  className,
  eager = false,
}: {
  fileId: string;
  alt: string;
  className?: string;
  eager?: boolean;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={routes.file(fileId)}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      className={cn('bg-muted object-cover', className)}
    />
  );
}
