import type { ReactNode } from 'react';
import { FileQuestion, Inbox, RefreshCw, SearchX, ShieldAlert, TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Button, buttonVariants } from '@/shared/ui/button';
import { Skeleton } from '@/shared/ui/skeleton';
import { cn } from '@/shared/lib/utils';

function StateBox({
  icon,
  title,
  children,
  action,
  role,
  className,
  uiKey,
  titleAs: TitleTag = 'p',
}: {
  icon: ReactNode;
  title: string;
  titleAs?: 'p' | 'h1' | 'h2';
  children?: ReactNode;
  action?: ReactNode;
  role?: 'alert' | 'status';
  className?: string;
  uiKey: string;
}) {
  return (
    <div
      role={role}
      data-ui-key={uiKey}
      className={cn(
        'flex flex-col items-center gap-3 rounded-md border border-dashed px-6 py-10 text-center',
        className,
      )}
    >
      <span aria-hidden className="text-muted-foreground [&>svg]:size-8">
        {icon}
      </span>
      <TitleTag className="text-base font-medium">{title}</TitleTag>
      {children ? <div className="text-muted-foreground max-w-prose">{children}</div> : null}
      {action ? <div className="mt-1 flex flex-wrap justify-center gap-2">{action}</div> : null}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
  className,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <StateBox
      icon={icon ?? <Inbox />}
      title={title}
      action={action}
      role="status"
      className={className}
      uiKey="state-empty"
    >
      {description}
    </StateBox>
  );
}

export function FilterEmptyState({
  action,
  message,
  resetHref,
  resetLabel,
}: {
  action?: ReactNode;
  message?: string;
  resetHref?: string;
  resetLabel?: string;
}) {
  const t = useTranslations('common');
  const reset = resetHref ? (
    <Link
      href={resetHref}
      scroll={false}
      data-ui-key="filter-reset"
      className={buttonVariants({ variant: 'outline' })}
    >
      {resetLabel ?? t('action.resetFilters')}
    </Link>
  ) : null;
  return (
    <StateBox
      icon={<SearchX />}
      title={message ?? t('state.filterEmpty')}
      action={
        action || reset ? (
          <>
            {reset}
            {action}
          </>
        ) : undefined
      }
      role="status"
      uiKey="state-filter-empty"
    />
  );
}

export function ErrorState({
  message,
  errorRef,
  action,
  onRetry,
  retryLabel,
}: {
  message?: string;
  errorRef?: string;
  action?: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  const t = useTranslations('common');
  const retry = onRetry ? (
    <Button variant="outline" onClick={onRetry} data-ui-key="error-retry">
      {retryLabel ?? t('action.retry')}
    </Button>
  ) : null;
  return (
    <StateBox
      icon={<TriangleAlert />}
      title={message ?? t('state.error')}
      action={
        action || retry ? (
          <>
            {retry}
            {action}
          </>
        ) : undefined
      }
      role="alert"
      uiKey="state-error"
    >
      {errorRef ? t('state.errorRef', { ref: errorRef }) : null}
    </StateBox>
  );
}

export function ForbiddenState({ action }: { action?: ReactNode }) {
  const t = useTranslations('common');
  return (
    <StateBox
      icon={<ShieldAlert />}
      title={t('screen.forbidden')}
      action={action}
      role="alert"
      uiKey="state-forbidden"
    >
      {t('state.forbidden')}
    </StateBox>
  );
}

export function NotFoundState({
  action,
  titleAs,
}: {
  action?: ReactNode;
  titleAs?: 'p' | 'h1' | 'h2';
}) {
  const t = useTranslations('common');
  return (
    <StateBox
      icon={<FileQuestion />}
      title={t('screen.notFound')}
      titleAs={titleAs}
      action={action}
      role="alert"
      uiKey="state-not-found"
    >
      {t('state.notFound')}
    </StateBox>
  );
}

export function ConflictState({ action }: { action?: ReactNode }) {
  const t = useTranslations('common');
  return (
    <StateBox
      icon={<RefreshCw />}
      title={t('state.versionConflict')}
      action={action}
      role="alert"
      uiKey="state-conflict"
    />
  );
}

export function ListSkeleton({
  rows = 5,
  variant = 'list',
  label,
}: {
  rows?: number;
  variant?: 'list' | 'grid' | 'detail';
  label?: string;
}) {
  const t = useTranslations('common');
  const a11y = { role: 'status' as const, 'aria-label': label ?? t('a11y.loading') };
  if (variant === 'grid') {
    return (
      <div {...a11y} data-variant="grid" className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex flex-col gap-2">
            <Skeleton className="aspect-[4/3] w-full" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        ))}
      </div>
    );
  }
  if (variant === 'detail') {
    return (
      <div {...a11y} data-variant="detail" className="flex flex-col gap-4">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-56 w-full" />
        {Array.from({ length: Math.min(rows, 3) }, (_, i) => (
          <Skeleton key={i} className="h-4 w-full" />
        ))}
      </div>
    );
  }
  return (
    <div {...a11y} data-variant="list" className="flex flex-col gap-2">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-14 w-full" />
      ))}
    </div>
  );
}
