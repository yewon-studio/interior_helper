import { notFound, redirect } from 'next/navigation';
import { requireProjectAccess } from '@/features/core';
import { getFieldSite } from '@/features/field/server/queries';
import { routes } from '@/shared/contracts/routes';

export default async function FieldSiteEntry({ params }: { params: Promise<{ project: string }> }) {
  const { project: projectId } = await params;
  await requireProjectAccess(projectId, ['field']);
  const site = await getFieldSite(projectId);
  if (!site) notFound();
  const first = site.tabs[0];
  redirect(first ? routes.field.site(projectId, first) : routes.field.photos(projectId));
}
