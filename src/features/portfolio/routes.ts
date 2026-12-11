import { routes } from '@/shared/contracts/routes';

export const portfolioRoutes = {
  home: (slug: string) => routes.portfolio.home(slug),
  work: (slug: string, workId: string) => routes.portfolio.work(slug, workId),
  my: (slug: string) => routes.portfolio.my(slug),
  settings: (slug: string) => routes.app.settings(slug, 'portfolio'),
  preview: (slug: string) => routes.app.portfolioPreview(slug),
  previewWork: (slug: string, workId: string) => routes.app.portfolioPreview(slug, workId),
} as const;

const enc = encodeURIComponent;

export function publicImageUrl(path: string): string {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
  return `${base}/storage/v1/object/public/portfolio-public/${path.split('/').map(enc).join('/')}`;
}
