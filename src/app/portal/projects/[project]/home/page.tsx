import { notFound } from 'next/navigation';
import { requireProjectAccess } from '@/features/core';
import { CustomerHome } from '@/features/core/components/customer-home';
import { getProject } from '@/features/core/server/project-queries';

export default async function CustomerHomePage({
  params,
}: {
  params: Promise<{ project: string }>;
}) {
  const { project: projectId } = await params;
  const access = await requireProjectAccess(projectId, ['customer']);
  const project = await getProject(projectId);
  if (!project) notFound();
  return (
    <main data-screen-id="CL-03">
      <CustomerHome project={project} access={access} />
    </main>
  );
}
