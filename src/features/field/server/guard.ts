import 'server-only';
import { notFound } from 'next/navigation';
import { requireProjectAccess } from '@/features/core';
import type { FieldTab } from '@/shared/contracts/screens';
import type { FieldSiteDetail } from '../types';
import { getFieldSite } from './queries';

export async function requireFieldTab(projectId: string, tab: FieldTab): Promise<FieldSiteDetail> {
  await requireProjectAccess(projectId, ['field']);
  const site = await getFieldSite(projectId);
  if (!site || !site.tabs.includes(tab)) notFound();
  return site;
}
