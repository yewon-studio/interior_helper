'use client';
import { useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { CircleUserRound, House, LayoutDashboard, LogIn, LogOut } from 'lucide-react';
import { logout } from '@/features/core/server/session-actions';
import { cn } from '@/shared/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import type { ViewerLabel } from '../lib/viewer';
import { portfolioRoutes } from '../routes';
import { getPortfolioAccount } from '../server/viewer-actions';

export function PortfolioAccountLink({ slug }: { slug: string }) {
  const t = useTranslations('portfolio.account');
  const tc = useTranslations('common.nav');
  const pathname = usePathname();
  const [account, setAccount] = useState<{ label: ViewerLabel; name: string | null }>({
    label: 'login',
    name: null,
  });
  const [, start] = useTransition();
  useEffect(() => {
    let alive = true;
    getPortfolioAccount(slug)
      .then((a) => alive && setAccount(a))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [slug]);

  if (account.label === 'login') {
    return (
      <Link
        href={portfolioRoutes.my(slug)}
        prefetch={false}
        className="focus-visible:ring-ring/50 bg-card hover:bg-muted inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border px-3 text-sm font-medium outline-none focus-visible:ring-3"
        data-ui-key="portfolio-account-link"
        data-state="login"
      >
        <LogIn aria-hidden className="size-4" />
        {t('login')}
      </Link>
    );
  }
  const Go = account.label === 'myHome' ? House : LayoutDashboard;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={tc('account')}
        className={cn(
          'focus-visible:ring-ring/50 hover:bg-muted grid size-9 shrink-0 place-items-center rounded-md outline-none focus-visible:ring-3',
        )}
        data-ui-key="portfolio-account-menu"
        data-state={account.label}
      >
        <CircleUserRound aria-hidden className="size-6 stroke-[1.75]" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-48">
        {account.name ? (
          <>
            <DropdownMenuGroup>
              <DropdownMenuLabel>{account.name}</DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
          </>
        ) : null}
        <DropdownMenuItem
          render={
            <Link
              href={portfolioRoutes.my(slug)}
              prefetch={false}
              data-ui-key="portfolio-account-link"
            />
          }
        >
          <Go aria-hidden />
          {t(account.label)}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onClick={() => start(() => logout({ next: pathname }))}
          data-ui-key="portfolio-logout"
        >
          <LogOut aria-hidden />
          {tc('logout')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
