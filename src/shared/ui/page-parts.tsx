import type { ReactNode } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ButtonLink } from '@/shared/ui/button-link';

export function PageHeader({
  title,
  description,
  meta,
  actions,
}: {
  title: ReactNode;
  description?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight wrap-anywhere">{title}</h1>
        {description ? <p className="text-muted-foreground mt-1">{description}</p> : null}
        {meta ? (
          <p className="text-muted-foreground text-meta mt-1" data-numeric>
            {meta}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function LoadMore({
  href,
  label,
  uiKey = 'list-load-more',
}: {
  href: string | null | undefined;
  label?: string;
  uiKey?: string;
}) {
  const t = useTranslations('common');
  if (!href) return null;
  return (
    <div className="flex justify-center pt-2">
      <ButtonLink href={href} scroll={false} variant="outline" data-ui-key={uiKey}>
        {label ?? t('action.loadMore')}
      </ButtonLink>
    </div>
  );
}

export function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  const t = useTranslations('common');
  return (
    <nav aria-label={t('nav.breadcrumb')} className="text-muted-foreground text-meta">
      <ol className="flex flex-wrap items-center gap-1">
        {items.map((it, i) => (
          <li key={`${it.label}-${i}`} className="flex min-w-0 items-center gap-1 wrap-anywhere">
            {i > 0 ? <ChevronRight aria-hidden className="size-3 shrink-0" /> : null}
            {it.href && i < items.length - 1 ? (
              <Link
                href={it.href}
                className="hover:text-foreground underline-offset-4 hover:underline"
              >
                {it.label}
              </Link>
            ) : (
              <span aria-current={i === items.length - 1 ? 'page' : undefined}>{it.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
