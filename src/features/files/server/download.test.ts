// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSupabaseFake } from '@/features/files/testing/supabase-fake';

vi.mock('@/shared/lib/supabase/server', () => ({ createServerSupabase: vi.fn() }));
vi.mock('@/shared/lib/supabase/admin', () => ({ createAdminSupabase: vi.fn() }));
vi.mock('@/shared/lib/logger', () => ({
  logger: { warn: vi.fn(), info: vi.fn(), error: vi.fn(), debug: vi.fn() },
  newRef: () => 'ref1234567',
}));
vi.mock('@/features/core', () => ({
  getAccessContext: vi.fn(() => {
    throw new Error('getAccessContext must not be used by the download route');
  }),
}));

import { createAdminSupabase } from '@/shared/lib/supabase/admin';
import { createServerSupabase } from '@/shared/lib/supabase/server';
import { parseImageSize, respondWithFile, SIGNED_URL_TTL_SECONDS } from './download';

const fileId = '00000000-0000-4000-8000-0000000000aa';
const readyRow = {
  id: fileId,
  bucket: 'project-files',
  path: 'c/p/design_original/x.pdf',
  original_name: '평면도.pdf',
  status: 'ready',
  mime: 'application/pdf',
};

function setup(opts: {
  user?: { id: string } | null;
  file?: unknown;
  files?: unknown[];
  fileError?: { code: string } | null;
}) {
  const user = createSupabaseFake(
    {
      files: [
        { data: opts.files ?? (opts.file ? [opts.file] : []), error: opts.fileError ?? null },
      ],
    },
    { user: opts.user === undefined ? { id: 'u1' } : opts.user },
  );
  const admin = createSupabaseFake({});
  vi.mocked(createServerSupabase).mockResolvedValue(user.client as never);
  vi.mocked(createAdminSupabase).mockReturnValue(admin.client as never);
  return { user, admin };
}

function expect404NoStore(res: Response) {
  expect(res.status).toBe(404);
  expect(res.headers.get('Cache-Control')).toBe('no-store');
  expect(res.headers.get('location')).toBeNull();
}

beforeEach(() => vi.clearAllMocks());

describe('respondWithFile (B-01, TC-903)', () => {
  it('잘못된 id 는 인증·DB 조회 없이 404 + no-store', async () => {
    const { user } = setup({});
    expect404NoStore(await respondWithFile('not-a-uuid', false));
    expect(createServerSupabase).not.toHaveBeenCalled();
    expect(user.auth.getUser).not.toHaveBeenCalled();
  });

  it('비로그인은 로그인 리다이렉트(307) 대신 404 + no-store — 유효 id 와 무효 id 가 같은 응답', async () => {
    const { admin } = setup({ user: null, file: readyRow });
    const valid = await respondWithFile(fileId, false);
    expect404NoStore(valid);
    expect(admin.storageApi.createSignedUrl).not.toHaveBeenCalled();
    const invalid = await respondWithFile('zzz', false);
    expect(invalid.status).toBe(valid.status);
  });

  it('로그인 확인을 기다리지 않고 파일 조회를 함께 시작한다', async () => {
    const { user } = setup({ file: readyRow });
    let answer: (v: { data: { user: { id: string } }; error: null }) => void = () => {};
    user.auth.getUser.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    const res = respondWithFile(fileId, false);
    await vi.waitFor(() => expect(user.callsOf('files')).toHaveLength(1));
    answer({ data: { user: { id: 'u1' } }, error: null });
    expect((await res).status).toBe(302);
  });

  it('RLS 로 보이지 않는 파일(행 없음)은 404 + no-store', async () => {
    const { admin } = setup({ file: null });
    expect404NoStore(await respondWithFile(fileId, false));
    expect(admin.storageApi.createSignedUrl).not.toHaveBeenCalled();
  });

  it('pending·rejected 파일은 업로더에게도 404 (ready 검사 유지)', async () => {
    for (const status of ['pending', 'rejected']) {
      const { admin } = setup({ file: { ...readyRow, status } });
      expect404NoStore(await respondWithFile(fileId, false));
      expect(admin.storageApi.createSignedUrl).not.toHaveBeenCalled();
    }
  });

  it('조회 오류도 존재를 드러내지 않고 404', async () => {
    setup({ fileError: { code: '42501' } });
    expect404NoStore(await respondWithFile(fileId, false));
  });

  it('볼 수 있는 ready 파일은 60초 서명 URL 로 302 + no-store', async () => {
    const { user, admin } = setup({ file: readyRow });
    const res = await respondWithFile(fileId, false);
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe('https://storage.test/signed');
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(user.hasOp('files', 'eq', ['id', fileId])).toBe(true);
    expect(admin.storageApi.createSignedUrl).toHaveBeenCalledWith(
      readyRow.path,
      SIGNED_URL_TTL_SECONDS,
      undefined,
    );
    expect(SIGNED_URL_TTL_SECONDS).toBe(60);
  });

  it('D-20 CAD·3D 등 미리보기 불가 형식은 download 요청이 없어도 항상 내려받기 서명', async () => {
    const { admin } = setup({
      file: {
        ...readyRow,
        path: 'c/p/design_original/x.dwg',
        original_name: '평면도.dwg',
        mime: 'image/vnd.dwg',
      },
    });
    await respondWithFile(fileId, false);
    expect(admin.storageApi.createSignedUrl).toHaveBeenCalledWith('c/p/design_original/x.dwg', 60, {
      download: '평면도.dwg',
    });
  });

  it('download=1 이면 원래 파일 이름으로 내려받기 서명', async () => {
    const { admin } = setup({ file: readyRow });
    await respondWithFile(fileId, true);
    expect(admin.storageApi.createSignedUrl).toHaveBeenCalledWith(readyRow.path, 60, {
      download: '평면도.pdf',
    });
  });

  describe('크기별 변환본', () => {
    const image = { ...readyRow, path: 'c/o.png', mime: 'image/png', kind: 'material_image' };
    const derived = (kind: string, status = 'ready') => ({
      ...image,
      id: `id-${kind}`,
      kind,
      status,
      path: `c/${kind}.webp`,
      mime: 'image/webp',
      derived_from: fileId,
    });
    const signedPath = (admin: ReturnType<typeof setup>['admin']) =>
      admin.storageApi.createSignedUrl.mock.calls[0]?.[0];

    it('요청한 크기의 변환본을 준다', async () => {
      const files = [derived('image_view'), image, derived('image_thumb')];
      const a = setup({ files });
      await respondWithFile(fileId, false, 'thumb');
      expect(signedPath(a.admin)).toBe('c/image_thumb.webp');
      const b = setup({ files });
      await respondWithFile(fileId, false, 'view');
      expect(signedPath(b.admin)).toBe('c/image_view.webp');
    });

    it('변환본이 없거나 준비 전이면 원본을 준다', async () => {
      for (const files of [[image], [image, derived('image_view', 'pending')]]) {
        const { admin } = setup({ files });
        expect((await respondWithFile(fileId, false, 'view')).status).toBe(302);
        expect(signedPath(admin)).toBe('c/o.png');
      }
    });

    it('원본이 보이지 않으면 변환본만 보여도 404', async () => {
      const { admin } = setup({ files: [derived('image_view')] });
      expect404NoStore(await respondWithFile(fileId, false, 'view'));
      expect(admin.storageApi.createSignedUrl).not.toHaveBeenCalled();
    });

    it('내려받기는 크기를 무시하고 원본을 준다', async () => {
      const { user, admin } = setup({ files: [image] });
      await respondWithFile(fileId, true, 'thumb');
      expect(user.hasOp('files', 'eq', ['id', fileId])).toBe(true);
      expect(signedPath(admin)).toBe('c/o.png');
    });

    it('모르는 크기 값은 무시한다', () => {
      expect(parseImageSize('view')).toBe('view');
      expect(parseImageSize('huge')).toBeNull();
      expect(parseImageSize(null)).toBeNull();
    });
  });

  it('서명 실패는 500 + no-store', async () => {
    const { admin } = setup({ file: readyRow });
    admin.storageApi.createSignedUrl.mockResolvedValueOnce({
      data: null,
      error: { message: 'boom' },
    });
    const res = await respondWithFile(fileId, false);
    expect(res.status).toBe(500);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
  });
});
