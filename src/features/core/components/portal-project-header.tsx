import { MapPin } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ProjectHeaderData } from '@/shared/contracts/integration';
import { cn } from '@/shared/lib/utils';
import { CUSTOMER_TITLE_CLASS } from '../customer-style';
import { ProjectStatusBadge } from './project-badges';

export const EYEBROW =
  'text-muted-foreground text-[11px] font-semibold tracking-[0.18em] uppercase';

export function PortalProjectHeader({ project }: { project: ProjectHeaderData }) {
  const t = useTranslations();
  return (
    <div className="pt-7 md:pt-12">
      <p className={EYEBROW}>{t('projects.portalHeader.eyebrow')}</p>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <h1
          className={cn(
            'max-w-full text-[26px] leading-tight tracking-tight wrap-anywhere md:text-4xl',
            CUSTOMER_TITLE_CLASS,
          )}
        >
          {project.name}
        </h1>
        <ProjectStatusBadge status={project.status} />
      </div>
      {project.siteAddress ? (
        <p className="text-muted-foreground mt-3 flex items-center gap-1.5 text-sm wrap-anywhere">
          <MapPin aria-hidden className="size-3.5 shrink-0" />
          {project.siteAddress}
        </p>
      ) : null}
    </div>
  );
}
