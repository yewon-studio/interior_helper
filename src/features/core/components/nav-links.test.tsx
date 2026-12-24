import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ usePathname: () => '/app/x-co' }));

import { BottomTabs, type NavItem } from './nav-links';

const tab = (badge: NavItem['badge']): NavItem[] => [
  { key: 'notifications', label: '알림', href: '/n', icon: 'notifications', badge },
];

afterEach(cleanup);

describe('BottomTabs 숫자', () => {
  it('숫자든 나중에 오는 값이든 보여 주고, 0 이면 숨긴다', async () => {
    for (const [badge, text] of [
      [3, '3알림'],
      [Promise.resolve(120), '99+알림'],
      [0, '알림'],
      [Promise.resolve(0), '알림'],
      [new Promise<number>(() => {}), '알림'],
    ] as const) {
      await act(async () => {
        render(<BottomTabs items={tab(badge)} label="메뉴" />);
      });
      expect(screen.getByRole('link').textContent).toBe(text);
      cleanup();
    }
  });
});
