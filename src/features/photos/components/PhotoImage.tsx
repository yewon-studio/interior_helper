import type { FileImageSize } from '@/shared/contracts/domain';
import { FileImage } from '@/features/files/components/FileImage';
import { cn } from '@/shared/lib/utils';

export function PhotoImage({
  fileId,
  alt,
  className,
  eager = false,
  size,
  signedSrc,
}: {
  fileId: string;
  alt: string;
  className?: string;
  eager?: boolean;
  size?: FileImageSize;
  signedSrc?: string;
}) {
  return (
    <FileImage
      fileId={fileId}
      size={size}
      signedSrc={signedSrc}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      className={cn('bg-muted object-cover', className)}
    />
  );
}
