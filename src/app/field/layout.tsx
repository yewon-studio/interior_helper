import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { getAccessContext } from '@/features/core';
import { AppShell } from '@/features/core/components/app-shell';
import { unreadCount } from '@/features/core/server/notification-queries';
import { routes } from '@/shared/contracts/routes';

export default async function FieldLayout({ children }: { children: ReactNode }) {
  const ctx = await getAccessContext();
  if (!ctx.areas.includes('field')) notFound();
  const [unread, t, tf] = await Promise.all([
    unreadCount('field'),
    getTranslations('common'),
    getTranslations('field'),
  ]);
  const sites = {
    key: 'sites',
    label: tf('nav.sites'),
    href: routes.field.home(),
    icon: 'projects',
  } as const;
  return (
    <AppShell
      homeHref={routes.field.home()}
      brand={t('appName')}
      navItems={[
        sites,
        { key: 'photos', label: t('nav.photos'), href: routes.field.photos(), icon: 'photos' },
      ]}
      tabItems={[
        sites,
        { key: 'photos', label: t('nav.photos'), href: routes.field.photos(), icon: 'photos' },
        {
          key: 'notifications',
          label: t('nav.notifications'),
          href: routes.field.notifications(),
          icon: 'notifications',
          badge: unread,
        },
      ]}
      notificationsHref={routes.field.notifications()}
      unread={unread}
      displayName={ctx.displayName}
      canSwitchArea={ctx.areas.length > 1}
    >
      {children}
    </AppShell>
  );
}
