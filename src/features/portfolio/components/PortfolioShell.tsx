import type { ReactNode } from 'react';
import Link from 'next/link';
import { cn } from '@/shared/lib/utils';
import { brandStyle, fontStyle, serif } from '../brand';
import type { PortfolioCompany } from '../lib/parse';
import { publicImageUrl } from '../routes';
import { PortfolioConsultScroll } from './PortfolioConsultScroll';
import { PortfolioContactBar } from './PortfolioContact';
import { PortfolioFooter } from './PortfolioFooter';

export function PortfolioShell({
  company,
  homeHref,
  banner,
  fontClassName,
  contactBar = true,
  account,
  children,
}: {
  company: PortfolioCompany;
  homeHref: string;
  banner?: ReactNode;
  fontClassName?: string;
  contactBar?: boolean;
  account?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div
      style={{
        ...brandStyle(company.pageTone),
        ...fontStyle(company.titleFont, company.bodyFont, company.titleWeight),
      }}
      className={cn('min-h-dvh [word-break:keep-all]', fontClassName)}
      data-ui-key="portfolio-shell"
      data-tone={company.pageTone}
      data-title-font={company.titleFont ?? 'serif'}
      data-body-font={company.bodyFont ?? 'pretendard'}
    >
      {banner}
      <header className="border-border border-b">
        <div className="mx-auto flex h-16 max-w-[1600px] items-center gap-3 px-4 md:h-[72px] md:px-8">
          <Link
            href={homeHref}
            className="focus-visible:ring-ring/50 flex min-w-0 items-center gap-2.5 rounded-sm outline-none focus-visible:ring-3"
            data-ui-key="portfolio-home-link"
          >
            {company.logoOnly && !company.logoHidden && company.logoPath ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={publicImageUrl(company.logoPath)}
                alt={company.name}
                className="h-[30px] w-auto max-w-[220px] object-contain md:h-[40px] md:max-w-[320px]"
                data-ui-key="portfolio-home-logo-only"
              />
            ) : company.logoHidden ? null : company.logoPath ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={publicImageUrl(company.logoPath)}
                alt=""
                width={32}
                height={32}
                className="size-8 rounded-md object-contain"
              />
            ) : (
              <span
                aria-hidden
                className={cn(
                  serif,
                  'bg-foreground text-background grid size-8 place-items-center rounded-md text-sm',
                )}
              >
                {company.name.slice(0, 1)}
              </span>
            )}
            {company.logoOnly && !company.logoHidden && company.logoPath ? null : (
              <span className="truncate font-semibold">{company.name}</span>
            )}
          </Link>
          <div className="ml-auto flex items-center gap-2">
            {company.contactPhone ||
            company.contactUrl ||
            company.csHours ||
            company.contactEmail ||
            company.snsLinks?.length ? (
              <PortfolioConsultScroll />
            ) : null}
            {account}
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-[1600px] px-4 md:px-8">{children}</div>
      <PortfolioFooter company={company} />
      {contactBar ? <PortfolioContactBar company={company} /> : null}
    </div>
  );
}
