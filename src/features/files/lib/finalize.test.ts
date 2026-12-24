import { afterEach, describe, expect, it, vi } from 'vitest';
import { finalizeUpload } from './finalize';

afterEach(() => vi.unstubAllGlobals());

describe('finalizeUpload (브라우저)', () => {
  it('완료 처리 경로로 POST 하고, 실패 응답도 오류 코드 그대로 돌려준다', async () => {
    const body = { ok: false, error: { code: 'NOT_FOUND' } };
    const fetchSpy = vi.fn(async () => Response.json(body, { status: 404 }));
    vi.stubGlobal('fetch', fetchSpy);
    expect(await finalizeUpload('f1')).toEqual(body);
    expect(fetchSpy).toHaveBeenCalledWith('/api/files/f1/finalize', {
      method: 'POST',
      credentials: 'same-origin',
    });
  });

  it('이 경로의 답이 아닌 응답(시간 초과 등)은 예외로 알려 네트워크 실패로 다시 시도하게 한다', async () => {
    for (const body of ['<html>', '{"error":{"code":"504"}}', 'null']) {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => new Response(body, { status: 504 })),
      );
      await expect(finalizeUpload('f1')).rejects.toThrow();
    }
  });
});
