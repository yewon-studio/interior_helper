import { useTranslations } from 'next-intl';
import { ImageIcon } from 'lucide-react';

export function PortfolioSampleSlideshow() {
  const t = useTranslations('portfolio.preview.sample');
  return (
    <section aria-label={t('slideLabel')} data-ui-key="portfolio-slideshow-sample">
      <div className="bg-muted text-muted-foreground relative flex aspect-[4/3] flex-col items-center justify-center gap-2 overflow-hidden rounded-[4px] px-6 text-center md:aspect-[21/9] md:max-h-[640px]">
        <ImageIcon aria-hidden className="size-8 stroke-[1.25] opacity-60" />
        <p className="text-sm font-medium">{t('slide')}</p>
        <p className="text-xs">{t('slideHint')}</p>
        <span className="bg-background/95 text-foreground absolute top-3 left-3 inline-flex h-6 items-center rounded-md px-2 text-xs font-medium">
          {t('badge')}
        </span>
      </div>
    </section>
  );
}
