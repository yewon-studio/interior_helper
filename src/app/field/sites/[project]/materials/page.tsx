import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { FieldMaterialList } from '@/features/field/components/FieldMaterialList';
import { requireFieldTab } from '@/features/field/server/guard';
import { listFieldMaterials } from '@/features/field/server/queries';
import { signImages } from '@/features/files/server/signed-images';
import { EmptyState } from '@/shared/ui/states';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('field');
  return { title: t('screen.materials') };
}

export default async function FieldMaterialsPage({
  params,
}: {
  params: Promise<{ project: string }>;
}) {
  const { project: projectId } = await params;
  await requireFieldTab(projectId, 'materials');
  const [rows, t] = await Promise.all([listFieldMaterials(projectId), getTranslations('field')]);
  const signed = await signImages(
    rows.map((m) => m.imageFileId),
    'thumb',
  );
  return (
    <main data-screen-id="FW-06" className="flex flex-col gap-4">
      <h1 className="sr-only">{t('screen.materials')}</h1>
      {rows.length === 0 ? (
        <EmptyState title={t('materials.empty')} />
      ) : (
        <FieldMaterialList materials={rows} signed={signed} />
      )}
    </main>
  );
}
