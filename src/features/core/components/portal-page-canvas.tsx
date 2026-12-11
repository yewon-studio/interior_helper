'use client';
import type { ReactNode } from 'react';
import { useSelectedLayoutSegment } from 'next/navigation';
import { PORTAL_TABS, type PortalTab } from '@/shared/contracts/screens';
import type { PageImages, PageTone } from '../page-theme';
import { PageCanvas } from './page-canvas';

export function PortalPageCanvas({
  tone,
  images,
  children,
}: {
  tone: PageTone;
  images: PageImages;
  children: ReactNode;
}) {
  const segment = useSelectedLayoutSegment();
  const tab = (PORTAL_TABS as readonly string[]).includes(segment ?? '')
    ? (segment as PortalTab)
    : null;
  return (
    <PageCanvas tone={tone} imageFileId={tab ? images[tab] : null} variant="fixed">
      {children}
    </PageCanvas>
  );
}
