import 'server-only';
import { cookies, headers } from 'next/headers';
import type { ProjectAccess } from '@/shared/contracts/integration';
import { CUSTOMER_PREVIEW_COOKIE } from '@/shared/lib/supabase/server';
import { findProjectAccess } from './access';

export { CUSTOMER_PREVIEW_COOKIE };
export const CUSTOMER_PREVIEW_MAX_AGE = 60 * 60;

export async function previewProjectId(): Promise<string | null> {
  const h = await headers();
  if (h.get('next-action')) return null;
  return (await cookies()).get(CUSTOMER_PREVIEW_COOKIE)?.value ?? null;
}

export async function findCustomerPreview(projectId: string): Promise<ProjectAccess | null> {
  if ((await previewProjectId()) !== projectId) return null;
  const editor = await findProjectAccess(projectId, ['editor']);
  if (!editor) return null;
  return { ...editor, as: 'customer', canConfirm: false, preview: true };
}
