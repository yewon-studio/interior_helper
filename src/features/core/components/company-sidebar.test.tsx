import { readFileSync } from 'node:fs';
import { act, cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ usePathname: () => '/app/x-co/projects/p1/designs' }));
vi.mock('./account-menu', () => ({ AccountMenu: () => null }));

import { CompanySidebar, type SidebarProps } from './company-sidebar';

const messages = Object.fromEntries(
  ['common', 'projects', 'portfolio'].map((ns) => [
    ns,
    JSON.parse(readFileSync(`messages/ko/${ns}.json`, 'utf8')),
  ]),
);
const nav = messages.common.nav;

async function show(over: Partial<SidebarProps>) {
  await act(async () => {
    render(
      <NextIntlClientProvider locale="ko" messages={messages}>
        <CompanySidebar
          slug="x-co"
          brand="엑스"
          displayName="담당자"
          canSwitchArea={false}
          unread={Promise.resolve(0)}
          unanswered={Promise.resolve(null)}
          projectNav={Promise.resolve({ projects: [], canCreate: false })}
          homepage={{ href: '/c/x-co', isPublic: true }}
          {...over}
        />
      </NextIntlClientProvider>,
    );
  });
}

afterEach(cleanup);

describe('CompanySidebar', () => {
  it('숫자·프로젝트 조회가 끝나지 않아도 메뉴를 먼저 보여 준다', async () => {
    const never = new Promise<never>(() => {});
    await show({ unread: never, unanswered: never, projectNav: never });
    expect(screen.getByText('엑스')).toBeTruthy();
    expect(screen.getByRole('link', { name: nav.projects })).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: nav.activeProjects })).toBeNull();
  });

  it('조회가 끝나면 숫자와 프로젝트를 채우고, 보고 있는 프로젝트를 펼친다', async () => {
    await show({
      unread: Promise.resolve(120),
      unanswered: Promise.resolve(9),
      projectNav: Promise.resolve({ projects: [{ id: 'p1', name: '한남동' }], canCreate: true }),
    });
    expect(screen.getByText('99+')).toBeTruthy();
    expect(screen.getByText('9')).toBeTruthy();
    expect(screen.getByRole('link', { name: '한남동' })).toBeTruthy();
    expect(screen.getByRole('link', { name: nav.newProject })).toBeTruthy();
    expect(document.querySelector('[data-ui-key="nav-project-designs-link"]')).toBeTruthy();
  });

  it('프로젝트도 만들 권한도 없으면 진행 중 프로젝트 영역을 두지 않는다', async () => {
    await show({});
    expect(screen.queryByRole('navigation', { name: nav.activeProjects })).toBeNull();
  });
});
