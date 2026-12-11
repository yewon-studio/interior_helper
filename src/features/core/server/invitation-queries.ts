import 'server-only';
import { createHash } from 'node:crypto';
// biome-ignore lint/style/noRestrictedImports: 기존 허용 예외
import { createAdminSupabase } from '@/shared/lib/supabase/admin';
import type { MemberRole, ParticipantRole } from '@/shared/contracts/domain';

export const INVITE_TOKEN_RE = /^[A-Za-z0-9_-]{16,128}$/;

export const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');

export type InvitationPreview =
  | {
      status: 'valid';
      companyName: string;
      email: string;
      role: MemberRole | ParticipantRole;
      area: 'app' | 'portal' | 'field';
    }
  | { status: 'used' | 'invalid' };

export async function getInvitationPreview(token: string): Promise<InvitationPreview> {
  if (!INVITE_TOKEN_RE.test(token)) return { status: 'invalid' };
  const admin = createAdminSupabase();
  const { data: inv } = await admin
    .from('invitations')
    .select(
      'company_id, project_id, email, member_role, participant_role, expires_at, accepted_at, revoked_at',
    )
    .eq('token_hash', sha256(token))
    .maybeSingle();
  if (!inv) return { status: 'invalid' };
  if (inv.accepted_at) return { status: 'used' };
  if (inv.revoked_at || new Date(inv.expires_at).getTime() <= Date.now())
    return { status: 'invalid' };
  const { data: company } = await admin
    .from('companies')
    .select('name')
    .eq('id', inv.company_id)
    .maybeSingle();
  const role = (inv.member_role ?? inv.participant_role) as MemberRole | ParticipantRole;
  return {
    status: 'valid',
    companyName: company?.name ?? '',
    email: inv.email,
    role,
    area: inv.project_id ? (inv.participant_role === 'customer' ? 'portal' : 'field') : 'app',
  };
}
