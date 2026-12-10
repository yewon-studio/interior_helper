'use client';
import { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { serifOnPhoto } from '../brand';
import { stepIndex, type PublicImage } from '../lib/grid';
import { publicImageUrl } from '../routes';

export interface Slide {
  id: string;
  title: string;
  href?: string;
  image: PublicImage;
}

export const SLIDE_INTERVAL_MS = 7000;
export const SLIDE_FADE_MS = 1400;

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';
function subscribeReduced(on: () => void) {
  const mq = window.matchMedia?.(REDUCED_QUERY);
  mq?.addEventListener?.('change', on);
  return () => mq?.removeEventListener?.('change', on);
}
function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia?.(REDUCED_QUERY)?.matches ?? false,
    () => false,
  );
}

export function PortfolioSlideshow({ slides }: { slides: Slide[] }) {
  const t = useTranslations('portfolio');
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hold, setHold] = useState(false);
  const [hidden, setHidden] = useState(false);
  const reduced = usePrefersReducedMotion();
  const multi = slides.length > 1;
  const [warm, setWarm] = useState<ReadonlySet<number>>(() => new Set([0]));
  const warmUp = (...ids: number[]) =>
    setWarm((prev) => (ids.every((i) => prev.has(i)) ? prev : new Set([...prev, ...ids])));
  const onShown = (i: number, active: boolean) =>
    warmUp(i, ...(active && multi ? [stepIndex(i, 1, slides.length)] : []));
  const running = multi && !paused && !hold && !hidden && !reduced;

  useEffect(() => {
    const on = () => setHidden(document.visibilityState === 'hidden');
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(
      () => setIndex((i) => stepIndex(i, 1, slides.length)),
      SLIDE_INTERVAL_MS,
    );
    return () => window.clearInterval(id);
  }, [running, slides.length]);

  if (!slides.length) return null;
  const current = slides[index] ?? slides[0]!;
  const go = (d: number) => setIndex((i) => stepIndex(i, d, slides.length));

  return (
    <section
      aria-roledescription={t('slideshow.roledescription')}
      aria-label={t('slideshow.label')}
      className="relative"
      onMouseEnter={() => setHold(true)}
      onMouseLeave={() => setHold(false)}
      onFocus={() => setHold(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHold(false);
      }}
      data-ui-key="portfolio-slideshow"
    >
      <div className="bg-muted relative aspect-[4/3] overflow-hidden rounded-[4px] md:aspect-[21/9] md:max-h-[640px]">
        <div aria-live={running ? 'off' : 'polite'} className="absolute inset-0">
          {slides.map((s, i) => {
            const active = i === index;
            const show = active || warm.has(i);
            return (
              <div
                key={s.id}
                role="group"
                aria-roledescription={t('slideshow.slide')}
                aria-label={t('slideshow.position', { current: i + 1, total: slides.length })}
                aria-hidden={!active}
                style={{ transitionDuration: `${SLIDE_FADE_MS}ms` }}
                className={cn(
                  'absolute inset-0 transition-opacity ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                  active ? 'opacity-100' : 'pointer-events-none opacity-0',
                )}
                data-testid="portfolio-slide"
              >
                {show ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={publicImageUrl(s.image.path)}
                    alt={s.image.caption || s.title}
                    width={s.image.width}
                    height={s.image.height}
                    loading={i === 0 ? 'eager' : 'lazy'}
                    fetchPriority={i === 0 ? 'high' : 'low'}
                    decoding="async"
                    onLoad={() => onShown(i, active)}
                    ref={(el) => {
                      if (el?.complete && el.naturalWidth > 0) onShown(i, active);
                    }}
                    className="h-full w-full object-cover"
                  />
                ) : null}
              </div>
            );
          })}
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/55 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 text-white md:p-8">
          {current.href ? (
            <Link
              href={current.href}
              className="group pointer-events-auto rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-white/70"
              data-ui-key="portfolio-slide-link"
            >
              <span className={cn(serifOnPhoto, 'block text-xl md:text-[28px] md:leading-tight')}>
                {current.title}
              </span>
              <span className="mt-1.5 inline-flex items-center gap-1 text-sm text-white/90 group-hover:underline">
                {t('slideshow.viewDetail')}
                <ArrowRight
                  aria-hidden
                  className="size-4 transition-transform duration-150 group-hover:translate-x-1 motion-reduce:transition-none"
                />
              </span>
            </Link>
          ) : current.title ? (
            <span className={cn(serifOnPhoto, 'block text-xl md:text-[28px] md:leading-tight')}>
              {current.title}
            </span>
          ) : (
            <span />
          )}
          {multi ? (
            <div className="flex shrink-0 items-center gap-1">
              <SlideButton
                label={t('public.prev')}
                onClick={() => go(-1)}
                uiKey="portfolio-slide-prev"
              >
                <ChevronLeft aria-hidden className="size-5" />
              </SlideButton>
              <SlideButton
                label={paused ? t('slideshow.play') : t('slideshow.pause')}
                onClick={() => setPaused((p) => !p)}
                uiKey="portfolio-slide-toggle"
                pressed={paused}
              >
                {paused ? (
                  <Play aria-hidden className="size-4" />
                ) : (
                  <Pause aria-hidden className="size-4" />
                )}
              </SlideButton>
              <SlideButton
                label={t('public.next')}
                onClick={() => go(1)}
                uiKey="portfolio-slide-next"
              >
                <ChevronRight aria-hidden className="size-5" />
              </SlideButton>
            </div>
          ) : null}
        </div>
      </div>

      {multi ? (
        <div className="mt-3 flex justify-center gap-1" data-ui-key="portfolio-slide-dots">
          {slides.map((s, i) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={t('slideshow.goTo', { n: i + 1, title: s.title })}
              aria-current={i === index ? 'true' : undefined}
              className="focus-visible:ring-ring/50 grid size-6 place-items-center rounded-full outline-none focus-visible:ring-3"
            >
              <span
                className={cn(
                  'block h-1.5 rounded-full transition-all duration-300 motion-reduce:transition-none',
                  i === index ? 'bg-foreground w-5' : 'bg-foreground/25 w-1.5',
                )}
              />
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}

function SlideButton({
  label,
  onClick,
  uiKey,
  pressed,
  children,
}: {
  label: string;
  onClick: () => void;
  uiKey: string;
  pressed?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      data-ui-key={uiKey}
      className="grid size-10 place-items-center rounded-full bg-black/35 text-white outline-none hover:bg-black/50 focus-visible:ring-3 focus-visible:ring-white/70"
    >
      {children}
    </button>
  );
}
