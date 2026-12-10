'use server';
import { z } from 'zod';
import { viewerLabelKey, type ViewerLabel } from '../lib/viewer';
import { loadPortfolioViewer } from './viewer-queries';
import { loadAccessContext } from '@/features/core/server/access';

const slugSchema = z.string().trim().min(1).max(40);

export async function getPortfolioAccountLabel(raw: unknown): Promise<ViewerLabel> {
  const slug = slugSchema.safeParse(raw);
  if (!slug.success) return 'login';
  return viewerLabelKey(await loadPortfolioViewer(slug.data));
}

export async function getPortfolioAccount(
  raw: unknown,
): Promise<{ label: ViewerLabel; name: string | null }> {
  const label = await getPortfolioAccountLabel(raw);
  if (label === 'login') return { label, name: null };
  const ctx = await loadAccessContext();
  return { label, name: ctx?.displayName ?? null };
}
