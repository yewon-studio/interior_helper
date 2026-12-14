import 'server-only';
import type { MemberRole } from '@/shared/contracts/domain';
import { createServerSupabase } from '@/shared/lib/supabase/server';
import { displayNames } from './participant-queries';

export interface CreatePermissionState {
  allowed: boolean;
  pending: boolean;
}

export async function getCreatePermission(
  companyId: string,
  role: MemberRole,
  userId: string,
): Promise<CreatePermissionState> {
  if (role === 'owner' || role === 'manager') return { allowed: true, pending: false };
  const supabase = await createServerSupabase();
  const [member, request] = await Promise.all([
    supabase
      .from('company_members')
      .select('can_create_projects')
      .eq('company_id', companyId)
      .eq('user_id', userId)
      .is('removed_at', null)
      .maybeSingle(),
    supabase
      .from('project_create_requests')
      .select('id')
      .eq('company_id', companyId)
      .eq('user_id', userId)
      .eq('status', 'pending')
      .maybeSingle(),
  ]);
  return {
    allowed: Boolean(member.data?.can_create_projects),
    pending: Boolean(request.data),
  };
}

export interface CreatePermissionRequestItem {
  id: string;
  userId: string;
  displayName: string;
  note: string;
  createdAt: string;
}

export async function listCreatePermissionRequests(
  companyId: string,
): Promise<CreatePermissionRequestItem[] | null> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('project_create_requests')
    .select('id, user_id, note, created_at')
    .eq('company_id', companyId)
    .eq('status', 'pending')
    .order('created_at', { ascending: true });
  if (error) return null;
  const names = await displayNames(data.map((r) => r.user_id));
  return data.map((r) => ({
    id: r.id,
    userId: r.user_id,
    displayName: names.get(r.user_id) ?? '—',
    note: r.note,
    createdAt: r.created_at,
  }));
}
