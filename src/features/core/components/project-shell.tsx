'use client';
import Link from 'next/link';
import { useRouter, useSelectedLayoutSegment } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { cn } from '@/shared/lib/utils';
import { NativeSelect } from '@/shared/ui/native-fields';

export function ProjectTabsNav({
  tabs,
  variant = 'default',
}: {
  tabs: { key: string; label: string; href: string }[];
  variant?: 'default' | 'underline';
}) {
  const t = useTranslations('common.nav');
  const segment = useSelectedLayoutSegment();
  const underline = variant === 'underline';
  return (
    <nav
      aria-label={t('projectNav')}
      className={cn(
        'scrollbar-none overflow-x-auto',
        underline ? '-mx-5 mt-7 px-5 md:mx-0 md:mt-9 md:px-0' : '-mx-1',
      )}
    >
      <ul className={cn('flex min-w-max border-b', underline ? 'gap-6 md:gap-8' : 'gap-1 px-1')}>
        {tabs.map((tab) => {
          const active = segment === tab.key;
          return (
            <li key={tab.key}>
              <Link
                href={tab.href}
                aria-current={active ? 'page' : undefined}
                data-ui-key={`project-tab-${tab.key}-link`}
                className={cn(
                  'text-muted-foreground hover:text-foreground -mb-px inline-flex items-center border-b-2 border-transparent',
                  underline ? 'h-11 text-[15px]' : 'h-10 px-3 text-sm font-medium',
                  active &&
                    (underline
                      ? 'border-foreground text-foreground font-semibold'
                      : 'border-primary text-foreground'),
                )}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function ProjectSwitcher({
  current,
  currentName,
  currentArchived = false,
  options,
}: {
  current: string;
  currentName?: string;
  currentArchived?: boolean;
  options: { id: string; name: string; href: string }[];
}) {
  const t = useTranslations('projects.switcher');
  const router = useRouter();
  const missing = !options.some((o) => o.id === current);
  const showCurrent = missing && currentName !== undefined;
  const count = options.length + (showCurrent ? 1 : 0);
  if (count < 2 || (missing && !showCurrent)) return null;
  return (
    <div className="w-full min-w-0 sm:w-56">
      <label htmlFor="project-switcher" className="sr-only">
        {t('label')}
      </label>
      <NativeSelect
        id="project-switcher"
        value={current}
        data-ui-key="project-switcher-select"
        onChange={(e) => {
          const target = options.find((o) => o.id === e.target.value);
          if (target) router.push(target.href);
        }}
      >
        {showCurrent ? (
          <option value={current} data-key="current-missing">
            {currentArchived ? t('archivedOption', { name: currentName }) : currentName}
          </option>
        ) : null}
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}
