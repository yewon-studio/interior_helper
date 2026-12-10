import 'server-only';
import { getAccessContext } from '@/features/core';

export async function canManageEstimates(companyId: string): Promise<boolean> {
  const ctx = await getAccessContext();
  const role = ctx.memberships.find((m) => m.companyId === companyId)?.role;
  return role === 'owner' || role === 'manager';
}
