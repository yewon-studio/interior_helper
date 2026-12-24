import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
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
    rerender(<FileImage {...props} signedSrc="https://s.test/2" />);
    expect(src()).toBe('https://s.test/2');
  });

  it('서명 URL 이 없으면 처음부터 권한 확인 경로를 쓴다', () => {
    render(<FileImage {...props} />);
    expect(src()).toBe('/api/files/f1?size=thumb');
  });
});
