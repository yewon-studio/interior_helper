'use client';
import { useState } from 'react';
import type { FileImageSize } from '@/shared/contracts/domain';
import { routes } from '@/shared/contracts/routes';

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
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = signedSrc && signedSrc !== failedSrc ? signedSrc : routes.file(fileId, { size });
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading={loading}
      decoding="async"
      className={className}
      onError={() => {
        if (signedSrc && src === signedSrc) setFailedSrc(signedSrc);
      }}
    />
  );
}
