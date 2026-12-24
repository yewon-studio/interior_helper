'use client';
import { useState } from 'react';
import type { FileImageSize } from '@/shared/contracts/domain';
import { routes } from '@/shared/contracts/routes';
import { isBrokenImage } from '@/features/files/lib/broken-image';

export function FileImage({
  fileId,
  size,
  signedSrc,
  alt,
  className,
  loading = 'lazy',
}: {
  fileId: string;
  size?: FileImageSize;
  signedSrc?: string;
  alt: string;
  className?: string;
  loading?: 'lazy' | 'eager';
}) {
  // 서명 URL 은 60초 뒤 만료된다. 늦게 화면에 들어온 이미지는 권한을 다시 확인하는 경로로 받는다
  const fallback = routes.file(fileId, { size });
  // 새로고침마다 서명 URL 이 바뀌므로, 같은 이미지는 처음 주소를 유지해 다시 내려받지 않는다
  const [shown, setShown] = useState({ key: fallback, src: signedSrc ?? fallback });
  if (shown.key !== fallback) setShown({ key: fallback, src: signedSrc ?? fallback });
  const showFallback = () => {
    if (shown.src !== fallback) setShown({ key: fallback, src: fallback });
  };
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={(img) => {
        if (isBrokenImage(img)) showFallback();
      }}
      src={shown.src}
      alt={alt}
      loading={loading}
      decoding="async"
      className={className}
      onError={showFallback}
    />
  );
}
