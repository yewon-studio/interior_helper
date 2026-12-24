// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSupabaseFake, type FakeResult } from '@/features/files/testing/supabase-fake';

vi.mock('@/shared/lib/supabase/server', () => ({ createServerSupabase: vi.fn() }));
vi.mock('@/shared/lib/supabase/admin', () => ({ createAdminSupabase: vi.fn() }));
vi.mock('@/shared/lib/logger', () => ({
  logger: { warn: vi.fn(), info: vi.fn(), error: vi.fn(), debug: vi.fn() },
  newRef: () => 'ref1234567',
}));

import { createAdminSupabase } from '@/shared/lib/supabase/admin';
import { createServerSupabase } from '@/shared/lib/supabase/server';
import { SIGNED_URL_TTL_SECONDS } from './download';
import { SIGN_DEADLINE_MS, signImages } from './signed-images';

const row = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  kind: 'material_image',
  bucket: 'project-files',
  path: `${id}.png`,
  status: 'ready',
  mime: 'image/png',
  derived_from: null,
  ...extra,
});
const thumbOf = (id: string) =>
  row(`${id}-t`, {
    kind: 'image_thumb',
    path: `${id}-t.webp`,
    mime: 'image/webp',
    derived_from: id,
  });

function setup(...results: FakeResult[]) {
  const user = createSupabaseFake({ files: results });
  const admin = createSupabaseFake({});
  vi.mocked(createServerSupabase).mockResolvedValue(user.client as never);
  vi.mocked(createAdminSupabase).mockReturnValue(admin.client as never);
  return { user, admin };
}

beforeEach(() => vi.clearAllMocks());

describe('signImages', () => {
  it('변환본을 우선하고 없으면 원본을 한 번의 요청으로 서명한다', async () => {
    const { user, admin } = setup({ data: [row('a'), thumbOf('a'), row('b')] });
    expect(await signImages(['a', 'b', 'a', null], 'thumb')).toEqual({
      a: 'https://storage.test/signed/a-t.webp',
      b: 'https://storage.test/signed/b.png',
    });
    expect(user.calls).toHaveLength(1);
    expect(admin.createSignedUrls).toHaveBeenCalledTimes(1);
    expect(admin.createSignedUrls).toHaveBeenCalledWith(
      ['a-t.webp', 'b.png'],
      SIGNED_URL_TTL_SECONDS,
    );
  });

  it('볼 수 없는 파일·준비 전 파일·이미지가 아닌 파일은 서명하지 않는다', async () => {
    const { admin } = setup({
      data: [
        thumbOf('hidden'),
        row('p', { status: 'pending' }),
        row('d', { mime: 'application/pdf' }),
      ],
    });
    expect(await signImages(['hidden', 'p', 'd'], 'thumb')).toEqual({});
    expect(admin.createSignedUrls).not.toHaveBeenCalled();
  });

  it('조회나 서명에 실패해도 화면을 막지 않고 빈 결과를 준다', async () => {
    setup({ data: null, error: { code: '42501' } });
    expect(await signImages(['a'], 'thumb')).toEqual({});

    const failed = setup({ data: [row('a')] });
    failed.admin.createSignedUrls.mockResolvedValueOnce({ data: null, error: { message: 'x' } });
    expect(await signImages(['a'], 'thumb')).toEqual({});

    const thrown = setup({ data: [row('a')] });
    thrown.admin.createSignedUrls.mockRejectedValueOnce(new Error('timeout'));
    expect(await signImages(['a'], 'thumb')).toEqual({});
  });

  it('저장소가 느리면 제한 시간 뒤 빈 결과로 화면을 먼저 보여 준다', async () => {
    vi.useFakeTimers();
    try {
      const { admin } = setup({ data: [row('a')] });
      admin.createSignedUrls.mockReturnValueOnce(new Promise(() => {}));
      const pending = signImages(['a'], 'thumb');
      await vi.advanceTimersByTimeAsync(SIGN_DEADLINE_MS);
      expect(await pending).toEqual({});
    } finally {
      vi.useRealTimers();
    }
  });

  it('이미지가 없으면 DB 를 조회하지 않고, 많으면 50개씩 나눠 조회한다', async () => {
    const none = setup();
    expect(await signImages([null], 'thumb')).toEqual({});
    expect(none.user.calls).toHaveLength(0);

    const ids = Array.from({ length: 51 }, (_, i) => `f${i}`);
    const many = setup(
      { data: ids.slice(0, 50).map((id) => row(id)) },
      { data: ids.slice(50).map((id) => row(id)) },
    );
    expect(Object.keys(await signImages(ids, 'thumb'))).toHaveLength(51);
    expect(many.user.calls).toHaveLength(2);
    expect(many.admin.createSignedUrls).toHaveBeenCalledTimes(1);
  });
});
