// PM-22 자재 수정 전용 페이지 (수정1차) — 시트 대신 화면 가득. 등록은 기존 시트(PM-05) 그대로.
import { requireEditorIn } from '@/features/designs/server/access';
import { getMaterial, listMaterialCategories } from '@/features/materials/server/queries';
import { MaterialEditForm } from '@/features/materials/components/MaterialEditForm';

export default async function MaterialEditPage({
  params,
}: {
  params: Promise<{ company: string; project: string; materialId: string }>;
}) {
  const { company, project, materialId } = await params;
  const access = await requireEditorIn(company, project);
  const [material, categories] = await Promise.all([
    getMaterial(project, materialId),
    listMaterialCategories(project),
  ]);
  return (
    <main data-screen-id="PM-22" className="mx-auto flex w-full max-w-[1280px] min-w-0 flex-col">
      <MaterialEditForm
        companySlug={access.companySlug}
        companyId={access.companyId}
        projectId={access.projectId}
        material={material}
        categories={categories}
      />
    </main>
  );
}
