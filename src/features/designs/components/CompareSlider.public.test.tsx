import { readFileSync } from 'node:fs';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CompareSlider,
  compareSrc,
  type CompareImage,
} from '@/features/designs/components/CompareSlider';

const ko = JSON.parse(readFileSync('messages/ko/designs.json', 'utf8'));

const pair: CompareImage[] = [
  {
    id: 'after',
    src: 'https://x.supabase.co/storage/v1/object/public/portfolio-public/c/w/after.webp',
    label: '애프터',
    designTitle: '거실',
    versionNo: null,
    pdfPage: null,
  },
  {
    id: 'before',
    src: 'https://x.supabase.co/storage/v1/object/public/portfolio-public/c/w/before.webp',
    label: '비포',
    designTitle: '거실',
    versionNo: null,
    pdfPage: null,
  },
];

function renderPublic(extra: Partial<Parameters<typeof CompareSlider>[0]> = {}) {
  return render(
    <NextIntlClientProvider locale="ko" messages={{ designs: ko }}>
      <CompareSlider
        images={pair}
        initialA="after"
        initialB="before"
        fixedPair
        sideLabels={{ a: '애프터', b: '비포' }}
        uiKey="portfolio-compare"
        {...extra}
      />
    </NextIntlClientProvider>,
  );
}

const settle = () =>
  act(async () => {
    await Promise.resolve();
  });

describe('CompareSlider — 공개용 사본', () => {
  const fetchSpy = vi.fn();
  beforeEach(() => vi.stubGlobal('fetch', fetchSpy));
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    fetchSpy.mockReset();
  });

  it('src 가 있으면 그 주소를 그대로 쓰고 접근 확인 요청(fetch)을 보내지 않는다', async () => {
    renderPublic();
    await settle();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(screen.getByTestId('compare-a')).toHaveAttribute('src', pair[0]!.src);
    expect(screen.getByTestId('compare-b')).toHaveAttribute('src', pair[1]!.src);
  });

  it('fixedPair 면 A/B 선택 상자를 숨기고, 라벨을 바꿔 보여 준다', async () => {
    renderPublic();
    await settle();
    for (const select of screen.queryAllByRole('combobox', { hidden: true })) {
      expect(select.closest('div')).toHaveClass('hidden');
    }
    expect(screen.getByText('애프터', { selector: 'span' })).toBeInTheDocument();
    expect(screen.getByText('비포', { selector: 'span' })).toBeInTheDocument();
  });

  it('키보드 조작과 data-ui-key 접두어가 그대로 동작한다', async () => {
    renderPublic();
    await settle();
    const handle = screen.getByRole('slider');
    expect(handle).toHaveAttribute('data-ui-key', 'portfolio-compare-handle');
    expect(handle).toHaveAttribute('aria-valuetext', '애프터 50% / 비포 50%');
    fireEvent.keyDown(handle, { key: 'End' });
    expect(handle).toHaveAttribute('aria-valuenow', '100');
  });

  it('공개 이미지가 깨지면 접근 불가가 아니라 로딩 실패(다시 시도)로 보인다', async () => {
    renderPublic();
    await settle();
    fireEvent.error(screen.getByTestId('compare-a'));
    expect(screen.getByRole('status')).toHaveTextContent(ko.compare.disabled.loadFailed);
    expect(screen.getByRole('button', { name: ko.compare.retry })).toBeInTheDocument();
  });
});

describe('CompareSlider — 비공개 도안', () => {
  const ids = ['00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002'];
  const images = pair.map((p, i) => ({ ...p, src: undefined, fileId: ids[i]! }));
  const fetchSpy = vi.fn();
  beforeEach(() => vi.stubGlobal('fetch', fetchSpy));
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    fetchSpy.mockReset();
  });

  it('이미지를 정상으로 받으면 확인 요청을 따로 보내지 않는다', async () => {
    renderPublic({ images });
    fireEvent.load(screen.getByTestId('compare-a'));
    fireEvent.load(screen.getByTestId('compare-b'));
    await settle();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('실패하면 한 번 확인해 접근 불가와 로딩 실패를 구분한다', async () => {
    fetchSpy.mockResolvedValue({ status: 404 });
    renderPublic({ images });
    fireEvent.error(screen.getByTestId('compare-a'));
    expect(await screen.findByText(ko.compare.disabled.denied)).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    cleanup();

    fetchSpy.mockResolvedValue({ status: 500 });
    renderPublic({ images });
    fireEvent.error(screen.getByTestId('compare-a'));
    await settle();
    await settle();
    expect(screen.getByRole('status')).toHaveTextContent(ko.compare.disabled.loadFailed);
    fireEvent.click(screen.getByRole('button', { name: ko.compare.retry }));
    expect(screen.getByTestId('compare-a')).toBeInTheDocument();
  });

  it('다시 시도로 불러온 뒤 늦게 온 404 는 무시한다', async () => {
    let answer: (res: { status: number }) => void = () => {};
    fetchSpy.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    renderPublic({ images });
    fireEvent.error(screen.getByTestId('compare-a'));
    fireEvent.click(screen.getByRole('button', { name: ko.compare.retry }));
    fireEvent.load(screen.getByTestId('compare-a'));
    answer({ status: 404 });
    await settle();
    await settle();
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByRole('slider')).toBeInTheDocument();
  });

  it('화면이 준비되기 전에 이미 깨진 이미지도 실패로 처리한다', async () => {
    fetchSpy.mockResolvedValue({ status: 404 });
    const complete = vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true);
    renderPublic({ images });
    expect(await screen.findByText(ko.compare.disabled.denied)).toBeInTheDocument();
    complete.mockRestore();
  });
});

describe('compareSrc', () => {
  it('src 우선, 없으면 권한 재검사 파일 라우트', () => {
    expect(compareSrc({ ...pair[0]! })).toBe(pair[0]!.src);
    expect(
      compareSrc({ ...pair[0]!, src: undefined, fileId: '00000000-0000-4000-8000-000000000001' }),
    ).toBe('/api/files/00000000-0000-4000-8000-000000000001?size=view');
  });
});

describe('CompareSlider — 틀 채우기 (fit)', () => {
  it('기본은 contain(도안), 포트폴리오 사진은 cover — 비포·애프터 비율이 달라도 둘 다 꽉 채움', () => {
    renderPublic();
    expect(screen.getByTestId('compare-a')).toHaveClass('object-contain');
    cleanup();
    renderPublic({ fit: 'cover' });
    expect(screen.getByTestId('compare-a')).toHaveClass('object-cover');
    expect(screen.getByTestId('compare-b')).toHaveClass('object-cover');
  });
});
