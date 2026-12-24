import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FileImage } from './FileImage';

const props = { fileId: 'f1', size: 'thumb', alt: '타일' } as const;
const src = () => screen.getByAltText('타일').getAttribute('src');

afterEach(cleanup);

describe('FileImage', () => {
  it('서명 URL 이 있으면 바로 쓰고, 만료되면 권한 확인 경로로 바꾼다', () => {
    const { rerender } = render(<FileImage {...props} signedSrc="https://s.test/1" />);
    expect(src()).toBe('https://s.test/1');
    fireEvent.error(screen.getByAltText('타일'));
    expect(src()).toBe('/api/files/f1?size=thumb');
    fireEvent.error(screen.getByAltText('타일'));
    expect(src()).toBe('/api/files/f1?size=thumb');
    rerender(<FileImage {...props} fileId="f2" signedSrc="https://s.test/2" />);
    expect(src()).toBe('https://s.test/2');
  });

  it('새로고침으로 서명 URL 이 바뀌어도 같은 이미지는 처음 주소를 유지한다', () => {
    const { rerender } = render(<FileImage {...props} signedSrc="https://s.test/1" />);
    rerender(<FileImage {...props} signedSrc="https://s.test/2" />);
    expect(src()).toBe('https://s.test/1');
  });

  it('화면이 준비되기 전에 이미 깨진 이미지도 권한 확인 경로로 바꾼다', () => {
    const complete = vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true);
    render(<FileImage {...props} signedSrc="https://s.test/1" />);
    expect(src()).toBe('/api/files/f1?size=thumb');
    complete.mockRestore();
  });

  it('서명 URL 이 없으면 처음부터 권한 확인 경로를 쓴다', () => {
    render(<FileImage {...props} />);
    expect(src()).toBe('/api/files/f1?size=thumb');
  });
});
