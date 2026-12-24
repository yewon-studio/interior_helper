// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSupabaseFake } from '@/features/files/testing/supabase-fake';

vi.mock('@/shared/lib/supabase/server', () => ({ createServerSupabase: vi.fn() }));

import { createServerSupabase } from '@/shared/lib/supabase/server';
import { getReadyUserId } from './access';

function setup(user: { id: string } | null, mustChange = false) {
  const fake = createSupabaseFake(
    {
      profiles: [{ data: { must_change_password: mustChange, temp_password_expires_at: null } }],
    },
    { user },
  );
  vi.mocked(createServerSupabase).mockResolvedValue(fake.client as never);
}

beforeEach(() => vi.clearAllMocks());

describe('getReadyUserId', () => {
  it('로그인했고 비밀번호 변경이 끝난 사용자만 id 를 준다', async () => {
    setup({ id: 'u1' });
    expect(await getReadyUserId()).toBe('u1');
    setup({ id: 'u1' }, true);
    expect(await getReadyUserId()).toBeNull();
    setup(null);
    expect(await getReadyUserId()).toBeNull();
  });
});
