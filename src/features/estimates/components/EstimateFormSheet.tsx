import { canManageEstimates } from '@/features/estimates/server/permission';
import { EstimateFormSheetClient } from '@/features/estimates/components/EstimateFormSheetClient';

export async function EstimateFormSheet(props: {
  mode: 'create' | 'newVersion';
  projectId: string;
  companyId: string;
  companySlug: string;
  estimateId?: string;
}) {
  if (!(await canManageEstimates(props.companyId))) return null;
  return <EstimateFormSheetClient {...props} />;
}
