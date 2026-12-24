import type { FileImageSize } from '@/shared/contracts/domain';
import { routes } from '@/shared/contracts/routes';
import { cn } from '@/shared/lib/utils';

export function PhotoImage({
  fileId,
  alt,
  className,
  eager = false,
  size,
}: {
  fileId: string;
  alt: string;
  className?: string;
  eager?: boolean;
  size?: FileImageSize;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={routes.file(fileId, { size })}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      className={cn('bg-muted object-cover', className)}
    />
  );
}
