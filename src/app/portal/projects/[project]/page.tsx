import { redirect } from 'next/navigation';
import { routes } from '@/shared/contracts/routes';

export default async function PortalProjectPage({
  params,
}: {
  params: Promise<{ project: string }>;
}) {
  const { project } = await params;
  redirect(routes.portal.project(project, 'home'));
}
