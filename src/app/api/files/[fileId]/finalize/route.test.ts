// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/features/files/server/finalize', () => ({ finalizeFile: vi.fn() }));

import { finalizeFile } from '@/features/files/server/finalize';
import { fail, ok } from '@/shared/contracts/errors';
import { POST } from './route';

const post = () =>
  POST(new Request('http://localhost/api/files/f1/finalize', { method: 'POST' }), {
    params: Promise.resolve({ fileId: 'f1' }),
  });

describe('POST /api/files/[fileId]/finalize', () => {
  it('결과를 JSON 으로 주고 저장하지 않게 한다', async () => {
    const result = ok({ fileId: 'f1', status: 'ready' as const });
    vi.mocked(finalizeFile).mockResolvedValue(result);
    const res = await post();
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual(result);
    expect(finalizeFile).toHaveBeenCalledWith('f1');
  });

  it('비로그인은 로그인 화면으로 보내지 않고 401, 그 밖의 실패는 알맞은 상태로 답한다', async () => {
    for (const [code, status] of [
      ['UNAUTHENTICATED', 401],
      ['NOT_FOUND', 404],
      ['FILE_NOT_READY', 409],
      ['INTERNAL', 500],
    ] as const) {
      vi.mocked(finalizeFile).mockResolvedValue(fail(code));
      const res = await post();
      expect(res.status).toBe(status);
      expect(await res.json()).toMatchObject({ error: { code } });
    }
  });
});
