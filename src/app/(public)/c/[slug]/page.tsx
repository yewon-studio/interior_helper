import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { PortfolioGrid } from '@/features/portfolio/components/PortfolioGrid';
import { PortfolioIntro } from '@/features/portfolio/components/PortfolioHeads';
import { PortfolioSlideshow } from '@/features/portfolio/components/PortfolioSlideshow';
import { slideshowWorks } from '@/features/portfolio/lib/grid';
import { shareCover } from '@/features/portfolio/lib/parse';
import { portfolioRoutes, publicImageUrl } from '@/features/portfolio/routes';
import { getPublicPortfolio } from '@/features/portfolio/server/public-queries';

type Props = { params: Promise<{ slug: string }>; searchParams?: Promise<{ my?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = await getPublicPortfolio(slug);
  if (!data) return {};
  const t = await getTranslations('portfolio');
  const title = t('screen.public', { company: data.company.name });
  const cover = shareCover(data.works);
  return {
    title: { absolute: title },
    description: data.company.intro || undefined,
    openGraph: {
      type: 'website',
      locale: 'ko_KR',
      siteName: data.company.name,
      title,
      description: data.company.intro || undefined,
      images: cover
        ? [{ url: publicImageUrl(cover.path), width: cover.width, height: cover.height }]
        : undefined,
    },
  };
}

export default async function PublicPortfolioPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const sp = (await searchParams) ?? {};
  const t = await getTranslations('portfolio.account');
  const data = await getPublicPortfolio(slug);
  if (!data) notFound();
  return (
    <main data-screen-id="PUB-10" className="flex flex-col gap-16 md:gap-24">
      {sp.my === 'none' ? (
        <p
          role="status"
          className="bg-card mt-6 rounded-md border px-4 py-3 text-sm"
          data-ui-key="portfolio-account-none"
        >
          {t('notLinked')}
        </p>
      ) : null}
      <div>
        <PortfolioIntro company={data.company} />
        <PortfolioSlideshow
          slides={
            data.mainSlides.length
              ? data.mainSlides.map((m) => ({ id: m.path, title: m.caption, image: m }))
              : slideshowWorks(data.works, data.company.featuredLimit).map((w) => ({
                  id: w.id,
                  title: w.title,
                  href: portfolioRoutes.work(data.company.slug, w.id),
                  image: w.cover,
                }))
          }
        />
      </div>
      <PortfolioGrid
        slug={data.company.slug}
        works={data.works}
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
