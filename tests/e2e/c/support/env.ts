import type { Browser, Page } from '@playwright/test';

const PASSWORD = process.env.E2E_SEED_PASSWORD ?? '';
export const hasSeed = PASSWORD !== '';

const row = (n: string) => `00000000-0000-4000-9000-${n}`;

export const seed = {
  slug: 'studio-x',
  p1: '00000000-0000-4000-b000-000000000001',
  p2: '00000000-0000-4000-b000-000000000002',
  q1: '00000000-0000-4000-b000-000000000003',
  p1Name: '반포 래미안 32평 리모델링',
  p2Name: '분당 오피스텔 부분 시공',
  requestU1: row('000000000701'),
  requestU2: row('000000000703'),
  photoPublic: row('000000000501'),
  photoField1Private: row('000000000502'),
  eventPublic: row('000000000601'),
  eventPrivate: row('000000000603'),
};

const ACCOUNTS = {
  OX: 'owner-x',
  PM1: 'pm1',
  PM2: 'pm2',
  U1: 'cust1',
  U2: 'cust2',
  U3: 'cust3',
  F1: 'field1',
  F2: 'field2',
  F3: 'field3',
  F4: 'field4',
  OY: 'owner-y',
} as const;

export type Who = keyof typeof ACCOUNTS;

export const emailOf = (who: Who) => `${ACCOUNTS[who]}@example.test`;

export async function loginAs(browser: Browser, who: Who): Promise<Page> {
  const context = await browser.newContext({ locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  const page = await context.newPage();
  await page.goto('/login');
  await page.locator('input[name="email"]').fill(emailOf(who));
  await page.locator('input[name="password"]').fill(PASSWORD);
  await Promise.all([
    page.waitForURL((url) => !url.pathname.startsWith('/login')),
    page.locator('[data-ui-key="login-form-submit"]').click(),
  ]);
  return page;
}

export const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

export const unique = (prefix: string) =>
  `${prefix} ${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export const kstMonth = (now: Date = new Date()) =>
  new Date(now.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 7);
