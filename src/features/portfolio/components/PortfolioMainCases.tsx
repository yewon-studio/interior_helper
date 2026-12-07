// 메인 사진 보드의 '아래 사례' 구역 (수정1차) — 프로젝트와 무관하게 직접 올린 사례 사진을 4:5 격자로.
// 사진이 하나도 없으면 페이지가 이 구역을 그리지 않는다 (빈 제목만 남지 않게). 링크 없는 사진 + 설명만.
import { useTranslations } from 'next-intl';
import { cn } from '@/shared/lib/utils';
import { serif } from '../brand';
import type { PublicImage } from '../lib/grid';
import { publicImageUrl } from '../routes';

export function PortfolioMainCases({ photos }: { photos: PublicImage[] }) {
  const t = useTranslations('portfolio.public');
  if (!photos.length) return null;
  return (
    <section
      aria-labelledby="portfolio-main-cases-title"
      className="flex flex-col gap-11 md:gap-12 md:px-2"
      data-ui-key="portfolio-main-cases"
    >
      <h2 id="portfolio-main-cases-title" className={cn(serif, 'text-[30px] md:text-[40px]')}>
        {t('mainCasesTitle')}
      </h2>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 md:gap-x-8 md:gap-y-[72px]">
        {photos.map((p, i) => (
          <li key={p.path} className="flex flex-col gap-[18px]">
            {/* eslint-disable-next-line @next/next/no-img-element -- 공개 버킷 주소 */}
            <img
              src={publicImageUrl(p.thumbPath)}
              alt={p.caption}
              width={p.width}
              height={p.height}
              loading={i < 3 ? 'eager' : 'lazy'}
              decoding="async"
              className="bg-muted aspect-[4/5] w-full object-cover"
            />
            {p.caption ? <p className="text-sm">{p.caption}</p> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
