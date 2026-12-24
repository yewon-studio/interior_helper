import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { QueueAction } from '../lib/upload-queue';

const refresh = vi.fn();
const setParam = vi.fn();
const run = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('@/features/files', () => ({ createUploadIntent: vi.fn(), finalizeUpload: vi.fn() }));
vi.mock('@/shared/hooks/use-search-param-state', () => ({
  useSearchParamState: () => ['1', setParam],
}));
vi.mock('../server/actions', () => ({ createPhoto: vi.fn() }));
vi.mock('../lib/exif-date', () => ({ readExifDate: async () => null }));
vi.mock('../lib/image-prep', async (original) => ({
  ...(await original<typeof import('../lib/image-prep')>()),
  prepareImage: async (file: File) => ({ ok: true, file }),
}));
vi.mock('./LocalThumb', () => ({ LocalThumb: () => null }));
vi.mock('../lib/upload-pipeline', () => ({
  runUploadItemWithRetry: (...args: unknown[]) => run(...args),
}));

import { PhotoUploadSheet } from './PhotoUploadSheet';

const messages = Object.fromEntries(
  ['common', 'errors', 'files', 'photos'].map((ns) => [
    ns,
    JSON.parse(readFileSync(`messages/ko/${ns}.json`, 'utf8')),
  ]),
);

async function uploadAll(names: string[]) {
  render(
    <NextIntlClientProvider locale="ko" messages={messages}>
      <PhotoUploadSheet projectId="p" companyId="c" allowPublic trigger="upload" />
    </NextIntlClientProvider>,
  );
  const files = names.map((n) => new File([new Uint8Array([1])], n, { type: 'image/jpeg' }));
  fireEvent.change(document.getElementById('photo-upload-input')!, { target: { files } });
  await waitFor(() =>
    expect(document.querySelectorAll('[data-stage="queued"]')).toHaveLength(names.length),
  );
  fireEvent.click(screen.getByRole('button', { name: messages.photos.upload.start }));
  await waitFor(() => expect(run).toHaveBeenCalledTimes(names.length));
}

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe('PhotoUploadSheet', () => {
  it('여러 장을 올려도 화면은 끝난 뒤 한 번만 새로고침한다', async () => {
    run.mockImplementation(async (key: string, _f, _c, _d, dispatch: (a: QueueAction) => void) =>
      dispatch({ type: 'stage', key, stage: 'done' }),
    );
    await uploadAll(['a.jpg', 'b.jpg', 'c.jpg', 'd.jpg']);
    await waitFor(() => expect(setParam).toHaveBeenCalledWith(null));
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('일부만 성공해도 성공한 사진이 보이도록 한 번 새로고침한다', async () => {
    run.mockImplementation(
      async (key: string, file: File, _c, _d, dispatch: (a: QueueAction) => void) =>
        dispatch(
          file.name === 'a.jpg'
            ? { type: 'stage', key, stage: 'done' }
            : { type: 'fail', key, error: { kind: 'network' } },
        ),
    );
    await uploadAll(['a.jpg', 'b.jpg']);
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    expect(setParam).not.toHaveBeenCalled();
  });
});
