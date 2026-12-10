import type { ReactNode } from 'react';
import { routes } from '@/shared/contracts/routes';
import { linkClass } from '@/shared/ui/styles';

export function FileDownloadLink({
  fileId,
  children,
  download = true,
  uiKey = 'file-download-link',
  className,
}: {
  fileId: string;
  children: ReactNode;
  download?: boolean;
  uiKey?: string;
  className?: string;
}) {
  return (
    <a
      href={routes.file(fileId, { download })}
      data-ui-key={uiKey}
      className={className ?? linkClass}
      rel="noopener"
    >
      {children}
    </a>
  );
}
