import { redirect } from 'next/navigation';
import { routes } from '@/shared/contracts/routes';

export default async function ProjectContainerPage({
  params,
}: {
  params: Promise<{ company: string; project: string }>;
}) {
  const { company, project } = await params;
  redirect(routes.app.project(decodeURIComponent(company), project, 'overview'));
}
