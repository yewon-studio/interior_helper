import Link from 'next/link';
import { cn } from '@/shared/lib/utils';

export type SegmentedTabItem = {
  key: string;
  href: string;
  label: string;
  current: boolean;
  uiKey?: string;
  count?: number;
};

export function SegmentedTabs({
  label,
  items,
  className,
}: {
  label: string;
  items: SegmentedTabItem[];
  className?: string;
}) {
  return (
    <nav aria-label={label} className={cn('max-w-full scrollbar-none overflow-x-auto', className)}>
      <ul className="bg-muted inline-flex min-w-max gap-1 rounded-lg p-1">
        {items.map((item) => (
          <li key={item.key}>
            <Link
              href={item.href}
              scroll={false}
              aria-current={item.current ? 'page' : undefined}
              data-ui-key={item.uiKey}
              className={cn(
                'focus-visible:ring-ring/50 inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm whitespace-nowrap outline-none focus-visible:ring-3',
                'motion-safe:transition-colors motion-safe:duration-150',
                item.current
                  ? 'bg-background text-foreground font-semibold shadow-sm'
                  : 'text-muted-foreground hover:text-foreground font-medium',
              )}
            >
              {item.label}
              {item.count !== undefined ? (
                <span className="text-muted-foreground text-xs" data-numeric>
                  {item.count}
                </span>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
