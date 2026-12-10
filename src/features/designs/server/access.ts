import 'server-only';
import { notFound } from 'next/navigation';
import { requireProjectAccess } from '@/features/core';
import type { ProjectAccess } from '@/shared/contracts/integration';

export async function requireEditorIn(company: string, projectId: string): Promise<ProjectAccess> {
  const access = await requireProjectAccess(projectId, ['editor']);
  if (access.companySlug !== company) notFound();
  return access;
}

export function requireCustomerOf(projectId: string): Promise<ProjectAccess> {
  return requireProjectAccess(projectId, ['customer']);
}
