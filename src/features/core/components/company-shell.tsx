import type { ReactNode } from 'react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { brandSans } from '@/features/portfolio/font';
import { routes } from '@/shared/contracts/routes';
import { AccountMenu } from './account-menu';
import { BottomTabs, type NavItem } from './nav-links';
import { CompanySidebar, type SidebarProps } from './company-sidebar';

const SCOPE = 'html:has([data-company-shell], [data-portal-shell])';

export const COMPANY_THEME_CSS = `
${SCOPE} {
  --font-pretendard: ${brandSans.style.fontFamily};
}
@media (prefers-color-scheme: light) {
  ${SCOPE} {
    --background: #ffffff;
    --primary: #2c2c2c;
    --primary-foreground: #ffffff;
    --ring: #2c2c2c;
    --accent: #f4f2ee;
    --accent-foreground: #2c2c2c;
    --muted: #f4f2ee;
    --secondary: #f4f2ee;
    --secondary-foreground: #2c2c2c;
    --border: #e7e3dc;
    --muted-foreground: #6b655c;
    --tone-brand-bg: #eeece7;
    --tone-brand-fg: #2c2c2c;
    --chat-mine: #4e3b2f;
    --chat-mine-foreground: #ffffff;
  }
}
@media (prefers-color-scheme: dark) {
  ${SCOPE} {
    --primary: #edeae6;
    --primary-foreground: #1c1917;
    --ring: #edeae6;
    --accent: #2a2724;
    --accent-foreground: #edeae6;
    --tone-brand-bg: #2e2a27;
    --tone-brand-fg: #edeae6;
    --chat-mine: #6b5040;
    --chat-mine-foreground: #ffffff;
  }
}`;

export async function CompanyShell({
  sidebar,
  tabItems,
  children,
}: {
  sidebar: SidebarProps;
  tabItems: NavItem[];
  children: ReactNode;
}) {
  const t = await getTranslations('common.nav');
  return (
    <div data-company-shell className="flex min-h-dvh">
      <style>{COMPANY_THEME_CSS}</style>
      <a
        href="#main"
        className="bg-primary text-primary-foreground sr-only z-50 rounded-md px-3 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        {t('skipToContent')}
      </a>
      <CompanySidebar {...sidebar} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="bg-card sticky top-0 z-40 flex h-14 items-center gap-2 border-b px-4 md:hidden">
          <Link
            href={routes.app.home(sidebar.slug)}
            className="min-w-0 flex-1 truncate font-semibold"
            data-ui-key="shell-home-link-mobile"
          >
            {sidebar.brand}
          </Link>
          <AccountMenu displayName={sidebar.displayName} canSwitchArea={sidebar.canSwitchArea} />
        </header>
        <div
          id="main"
          className="mx-auto w-full max-w-[1240px] min-w-0 flex-1 px-4 py-5 pb-24 md:px-8 md:py-7 md:pb-10"
        >
          {children}
        </div>
      </div>
      <BottomTabs items={tabItems} label={t('menu')} />
    </div>
  );
}
