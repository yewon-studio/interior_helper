import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { requireCompanyStaff } from '@/features/core';
import { PortfolioGrid } from '@/features/portfolio/components/PortfolioGrid';
import { PortfolioIntro } from '@/features/portfolio/components/PortfolioHeads';
import { PortfolioSampleSlideshow } from '@/features/portfolio/components/PortfolioSampleSlideshow';
import { PortfolioSlideshow } from '@/features/portfolio/components/PortfolioSlideshow';
import { slideshowWorks, type PublicWorkCard } from '@/features/portfolio/lib/grid';
import { portfolioRoutes } from '@/features/portfolio/routes';
import { getPortfolioPreview } from '@/features/portfolio/server/preview-queries';

export const metadata = { robots: { index: false, follow: false } };

export default async function PortfolioPreviewPage({
  params,
}: {
  params: Promise<{ company: string }>;
}) {
  const { company } = await params;
  const staff = await requireCompanyStaff(company);
  const data = await getPortfolioPreview(staff.companyId);
  if (!data) notFound();
  const slug = data.company.slug;
  const drafts = new Set(data.works.filter((w) => w.status === 'draft').map((w) => w.id));
  const empty = data.works.length === 0;
  const t = await getTranslations('portfolio.preview.sample');
  const sampleWorks: PublicWorkCard[] = SAMPLE_SPACES.map((spaces, i) => ({
    id: `sample-${i + 1}`,
    title: t('title', { n: i + 1 }),
    areaLabel: t('area'),
    sizePyeong: SAMPLE_PY[i] ?? null,
    spaces,
    completedOn: null,
    durationWeeks: SAMPLE_WEEKS[i] ?? null,
    isFeatured: false,
    cover: null,
  }));
  return (
    <main data-screen-id="PM-65" data-state="preview" className="flex flex-col gap-16 md:gap-24">
      {empty ? (
        <p
          role="status"
          className="bg-card -mb-10 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border px-4 py-3 text-sm md:-mb-16"
          data-ui-key="portfolio-preview-sample-notice"
        >
          <span>{t('notice')}</span>
          <Link
            href={portfolioRoutes.settings(slug)}
            className="font-medium underline underline-offset-4"
          >
            {t('addWork')}
          </Link>
        </p>
      ) : null}
      <div>
        <PortfolioIntro company={data.company} />
        {empty && !data.mainSlides.length ? <PortfolioSampleSlideshow /> : null}
        <PortfolioSlideshow
          slides={
            data.mainSlides.length
              ? data.mainSlides.map((m) => ({ id: m.path, title: m.caption, image: m }))
              : slideshowWorks(data.works, data.company.featuredLimit).map((w) => ({
                  id: w.id,
                  title: w.title,
                  href: portfolioRoutes.previewWork(slug, w.id),
                  image: w.cover,
                }))
          }
        />
      </div>
      <PortfolioGrid
        slug={slug}
        works={empty ? sampleWorks : data.works}
        sample={empty}
        preview
        draftIds={[...drafts]}
        layout={data.company.worksLayout}
        galleryFilter={data.company.galleryFilter}
        carouselPer={data.company.carouselPer}
        mobileLayout={data.company.mobileWorksLayout}
        mobileCols={data.company.mobileGalleryCols}
        labels={data.company.labels}
      />
    </main>
  );
}

const SAMPLE_SPACES: PublicWorkCard['spaces'][] = [
  ['living', 'kitchen'],
  ['bedroom'],
  ['bathroom'],
  ['living'],
  ['kitchen', 'bathroom'],
  ['bedroom', 'living'],
];
const SAMPLE_PY = [32, 24, 45, 33, 29, 38];
const SAMPLE_WEEKS = [8, 6, 10, 7, 5, 9];
