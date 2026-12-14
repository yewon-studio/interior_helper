import type { Browser, Page } from '@playwright/test';

export const PW = process.env.E2E_SEED_PASSWORD ?? '';
export const SLUG = 'studio-x';
export const P1 = '00000000-0000-4000-b000-000000000001';
export const sid = (n: number) => `00000000-0000-4000-9000-${String(n).padStart(12, '0')}`;
export const SEED = {
  materialConfirmed: sid(301),
  materialPublic: sid(302),
  materialPrivate: sid(303),
  estimate: sid(401),
  estimateV1File: sid(7),
  estimateV2File: sid(8),
} as const;

export type Account = 'owner-x' | 'pm1' | 'cust1' | 'cust2' | 'cust3';

export async function login(page: Page, who: Account) {
  await page.goto('/login');
  await page.locator('input[name="email"]').fill(`${who}@example.test`);
  await page.locator('input[name="password"]').fill(PW);
  await Promise.all([
    page.waitForURL((url) => !url.pathname.startsWith('/login')),
    page.locator('[data-ui-key="login-form-submit"]').click(),
  ]);
}

export async function loginAs(browser: Browser, who: Account): Promise<Page> {
  const context = await browser.newContext({ locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  const page = await context.newPage();
  await login(page, who);
  return page;
}

export const app = {
  materials: () => `/app/${SLUG}/projects/${P1}/materials`,
  material: (id: string) => `/app/${SLUG}/projects/${P1}/materials/${id}`,
  designs: () => `/app/${SLUG}/projects/${P1}/designs`,
  estimate: (id: string, v?: number) =>
    `/app/${SLUG}/projects/${P1}/estimates/${id}${v ? `?v=${v}` : ''}`,
  overview: () => `/app/${SLUG}/projects/${P1}/overview`,
};
export const portal = {
  material: (id: string) => `/portal/projects/${P1}/materials/${id}`,
  design: (id: string) => `/portal/projects/${P1}/designs/${id}`,
  estimate: (id: string, v?: number) =>
    `/portal/projects/${P1}/estimates/${id}${v ? `?v=${v}` : ''}`,
};

export const key = (k: string) => `[data-ui-key="${k}"]`;
