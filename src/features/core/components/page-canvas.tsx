import type { ReactNode } from 'react';
import { routes } from '@/shared/contracts/routes';
import { cn } from '@/shared/lib/utils';
import { PAGE_TONE_CLASS, type PageTone } from '../page-theme';

export function PageCanvas({
  tone,
  imageFileId,
  variant,
  children,
}: {
  tone: PageTone;
  imageFileId: string | null | undefined;
  variant: 'fixed' | 'contained';
  children: ReactNode;
}) {
  const styled = tone !== 'default' || !!imageFileId;
  if (!styled) return <div className="flex flex-col gap-5">{children}</div>;
  const fixed = variant === 'fixed';
  return (
    <div
      className={cn(
        PAGE_TONE_CLASS[tone],
        'relative',
        !fixed && 'isolate min-h-[28rem] overflow-hidden rounded-xl border p-3 sm:p-5',
      )}
      data-ui-key="page-canvas"
      data-tone={tone}
    >
      <div
        aria-hidden
        className={cn('-z-10 bg-(--page-canvas)', fixed ? 'fixed inset-0' : 'absolute inset-0')}
      >
        {imageFileId ? (
          <>
            <div
              className="absolute inset-0 bg-cover bg-center"
              style={{ backgroundImage: `url(${routes.file(imageFileId)})` }}
              data-ui-key="page-image"
            />
            <div className="absolute inset-0 bg-linear-to-b from-transparent via-transparent via-40% to-(--page-canvas)" />
          </>
        ) : null}
      </div>
      <div className={cn(imageFileId && (fixed ? 'pt-[16vh] sm:pt-[22vh]' : 'pt-24 sm:pt-32'))}>
        <div className="flex flex-col gap-5 rounded-2xl bg-(--page-surface)/92 p-4 shadow-sm backdrop-blur-sm sm:p-6">
          {children}
        </div>
      </div>
    </div>
  );
}
