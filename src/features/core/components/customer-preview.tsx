import { useTranslations } from 'next-intl';
import { Eye, LogOut } from 'lucide-react';
import { buttonVariants } from '@/shared/ui/button';
import { routes } from '@/shared/contracts/routes';
import { cn } from '@/shared/lib/utils';

export function CustomerPreviewButton({
  companySlug,
  projectId,
}: {
  companySlug: string;
  projectId: string;
}) {
  const t = useTranslations('projects.customerPreview');
  return (
    <a
      href={routes.app.customerPreview(companySlug, projectId)}
      className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'shrink-0')}
      data-ui-key="customer-preview-open"
    >
      <Eye aria-hidden />
      {t('open')}
    </a>
  );
}

export function CustomerPreviewBanner({
  projectId,
  isPublic,
}: {
  projectId: string;
  isPublic: boolean;
}) {
  const t = useTranslations('projects.customerPreview');
  return (
    <div
      role="status"
      data-ui-key="customer-preview-banner"
      className="bg-tone-info-bg text-tone-info-fg border-tone-info-fg/30 sticky top-0 z-20 mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border px-3 py-2 text-sm"
    >
      <Eye aria-hidden className="size-4 shrink-0" />
      <span className="min-w-0 flex-1">
        <b className="font-semibold">{t('bannerTitle')}</b> · {t('bannerBody')}
        {isPublic ? null : <span className="block">{t('notPublic')}</span>}
      </span>
      <a
        href={routes.portal.previewExit(projectId)}
        className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'bg-background')}
        data-ui-key="customer-preview-exit"
      >
        <LogOut aria-hidden />
        {t('exit')}
      </a>
    </div>
  );
}
