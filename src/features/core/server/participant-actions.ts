'use server';
import { createHash, randomBytes } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { createServerSupabase } from '@/shared/lib/supabase/server';
import { fail, ok, type ActionResult } from '@/shared/contracts/errors';
import { routes } from '@/shared/contracts/routes';
import { dbFail, formToObject, parseInput } from '@/shared/lib/action';
import {
  assignPmSchema,
  companyAccessRevokeSchema,
  inviteRevokeSchema,
  memberInviteSchema,
  memberRemoveSchema,
  memberRoleSchema,
  participantRevokeSchema,
  participantUpdateSchema,
  projectInviteSchema,
} from '../schema';
import { findProjectAccess, loadAccessContext } from './access';

const appOrigin = () => process.env.APP_ORIGIN ?? 'http://localhost:3000';

function newInviteToken() {
  const token = randomBytes(32).toString('base64url');
  return { token, hash: createHash('sha256').update(token).digest('hex') };
}

function revalidateSettings(slug: string, projectId: string) {
  revalidatePath(routes.app.project(slug, projectId, 'settings'));
}

export type InviteLink = { link: string; expiresAt: string };

export async function createProjectInvite(
  _prev: ActionResult<InviteLink> | null,
  form: FormData,
): Promise<ActionResult<InviteLink>> {
  const parsed = parseInput(projectInviteSchema, formToObject(form));
  if (!parsed.ok) return parsed.result;
  const v = parsed.data;
  const access = await findProjectAccess(v.projectId, ['editor']);
  const ctx = await loadAccessContext();
  if (!access || !ctx) return fail('NOT_FOUND');

  const { token, hash } = newInviteToken();
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('invitations')
    .insert({
      company_id: access.companyId,
      project_id: v.projectId,
      email: v.email,
      participant_role: v.role,
      can_confirm: v.role === 'customer' && v.canConfirm,
      valid_from: v.validFrom,
      valid_until: v.validUntil,
      token_hash: hash,
      created_by: ctx.userId,
    })
    .select('expires_at')
    .single();
  if (error) return dbFail('invite.project.create_failed', error, { projectId: v.projectId });
  revalidateSettings(access.companySlug, v.projectId);
  return ok({ link: `${appOrigin()}${routes.invite(token)}`, expiresAt: data.expires_at });
}

export async function createMemberInvite(
  _prev: ActionResult<InviteLink> | null,
  form: FormData,
): Promise<ActionResult<InviteLink>> {
  const parsed = parseInput(memberInviteSchema, formToObject(form));
  if (!parsed.ok) return parsed.result;
  const v = parsed.data;
  const ctx = await loadAccessContext();
  const member = ctx?.memberships.find((m) => m.companyId === v.companyId);
  if (!ctx || !member) return fail('NOT_FOUND');
  if (member.role === 'pm' || (v.role === 'manager' && member.role !== 'owner'))
    return fail('FORBIDDEN');

  const { token, hash } = newInviteToken();
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('invitations')
    .insert({
      company_id: v.companyId,
      project_id: null,
      email: v.email,
      member_role: v.role,
      token_hash: hash,
      created_by: ctx.userId,
    })
    .select('expires_at')
    .single();
  if (error) return dbFail('invite.member.create_failed', error, { companyId: v.companyId });
  revalidatePath(routes.app.settings(member.slug, 'members'));
  return ok({ link: `${appOrigin()}${routes.invite(token)}`, expiresAt: data.expires_at });
}

export async function revokeInvite(raw: unknown): Promise<ActionResult<null>> {
  const parsed = parseInput(inviteRevokeSchema, raw);
  if (!parsed.ok) return parsed.result;
  const v = parsed.data;
  const ctx = await loadAccessContext();
  if (!ctx) return fail('NOT_FOUND');
  const supabase = await createServerSupabase();
  const { data: inv, error: readError } = await supabase
    .from('invitations')
    .select('id, company_id, project_id')
    .eq('id', v.inviteId)
    .is('accepted_at', null)
    .is('revoked_at', null)
    .maybeSingle();
  if (readError) return dbFail('invite.revoke.read_failed', readError, { objectId: v.inviteId });
  if (!inv) return fail('NOT_FOUND');
  if ((inv.project_id ?? null) !== (v.projectId ?? null)) return fail('NOT_FOUND');

  let slug: string | undefined;
  if (inv.project_id) {
    const access = await findProjectAccess(inv.project_id, ['editor']);
    if (!access || access.companyId !== inv.company_id) return fail('NOT_FOUND');
    slug = access.companySlug;
  } else {
    const m = ctx.memberships.find((x) => x.companyId === inv.company_id);
    if (!m || (m.role !== 'owner' && m.role !== 'manager')) return fail('NOT_FOUND');
    slug = m.slug;
  }

  const { data, error } = await supabase
    .from('invitations')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', inv.id)
    .eq('company_id', inv.company_id)
    .is('accepted_at', null)
    .is('revoked_at', null)
    .select('id')
    .maybeSingle();
  if (error) return dbFail('invite.revoke.failed', error, { objectId: v.inviteId });
  if (!data) return fail('NOT_FOUND');
  if (inv.project_id) revalidateSettings(slug, inv.project_id);
  else revalidatePath(routes.app.settings(slug, 'members'));
  return ok(null);
}

export async function assignPm(raw: unknown): Promise<ActionResult<null>> {
  const parsed = parseInput(assignPmSchema, raw);
  if (!parsed.ok) return parsed.result;
  const v = parsed.data;
  const access = await findProjectAccess(v.projectId, ['editor']);
  const ctx = await loadAccessContext();
  if (!access || !ctx) return fail('NOT_FOUND');

  const supabase = await createServerSupabase();
  const { error } = await supabase.from('project_participants').insert({
    company_id: access.companyId,
    project_id: v.projectId,
    user_id: v.userId,
    role: 'pm',
    invited_by: ctx.userId,
  });
  if (error?.code === '23505') {
    const { data: row, error: e2 } = await supabase
      .from('project_participants')
      .update({ revoked_at: null, valid_from: null, valid_until: null })
      .eq('project_id', v.projectId)
      .eq('user_id', v.userId)
      .eq('role', 'pm')
      .select('id')
      .maybeSingle();
    if (e2) return dbFail('participant.pm.reassign_failed', e2, { projectId: v.projectId });
    if (!row) return fail('NOT_FOUND');
  } else if (error) {
    return dbFail('participant.pm.assign_failed', error, { projectId: v.projectId });
  }
  revalidateSettings(access.companySlug, v.projectId);
  return ok(null);
}

export async function updateParticipant(
  _prev: ActionResult<{ version: number }> | null,
  form: FormData,
): Promise<ActionResult<{ version: number }>> {
  const parsed = parseInput(participantUpdateSchema, formToObject(form));
  if (!parsed.ok) return parsed.result;
  const v = parsed.data;
  const access = await findProjectAccess(v.projectId, ['editor']);
  if (!access) return fail('NOT_FOUND');
  const supabase = await createServerSupabase();
  const { data: row } = await supabase
    .from('project_participants')
    .select('role')
    .eq('id', v.participantId)
    .eq('project_id', v.projectId)
    .maybeSingle();
  if (!row) return fail('NOT_FOUND');
  if (v.displayName !== undefined && row.role !== 'pm') {
    const { error: nameError } = await supabase.rpc('update_participant_name', {
      p_project: v.projectId,
      p_participant: v.participantId,
      p_display_name: v.displayName,
    });
    if (nameError) return dbFail('participant.name.failed', nameError, { projectId: v.projectId });
  }
  const { data, error } = await supabase
    .from('project_participants')
    .update({
      valid_from: v.validFrom,
      valid_until: v.validUntil,
      can_confirm: row.role === 'customer' ? v.canConfirm : false,
    })
    .eq('id', v.participantId)
    .eq('project_id', v.projectId)
    .eq('version', v.baseVersion)
    .select('version')
    .maybeSingle();
  if (error) return dbFail('participant.update.failed', error, { projectId: v.projectId });
  if (!data) return fail('VERSION_CONFLICT');
  revalidateSettings(access.companySlug, v.projectId);
  return ok({ version: data.version });
}

export async function revokeParticipant(raw: unknown): Promise<ActionResult<null>> {
  const parsed = parseInput(participantRevokeSchema, raw);
  if (!parsed.ok) return parsed.result;
  const v = parsed.data;
  const access = await findProjectAccess(v.projectId, ['editor']);
  if (!access) return fail('NOT_FOUND');
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('project_participants')
    .update({ revoked_at: new Date().toISOString(), can_confirm: false })
    .eq('id', v.participantId)
    .eq('project_id', v.projectId)
    .eq('version', v.baseVersion)
    .select('id')
    .maybeSingle();
  if (error) return dbFail('participant.revoke.failed', error, { projectId: v.projectId });
  if (!data) return fail('VERSION_CONFLICT');
  revalidateSettings(access.companySlug, v.projectId);
  return ok(null);
}

export async function changeMemberRole(raw: unknown): Promise<ActionResult<null>> {
  const parsed = parseInput(memberRoleSchema, raw);
  if (!parsed.ok) return parsed.result;
  const v = parsed.data;
  const ctx = await loadAccessContext();
  const me = ctx?.memberships.find((m) => m.companyId === v.companyId);
  if (!me) return fail('NOT_FOUND');
  if (me.role !== 'owner') return fail('FORBIDDEN');
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('company_members')
    .update({ role: v.role })
    .eq('id', v.memberId)
    .eq('company_id', v.companyId)
    .eq('version', v.baseVersion)
    .select('id')
    .maybeSingle();
  if (error) return dbFail('member.role.failed', error, { companyId: v.companyId });
  if (!data) return fail('VERSION_CONFLICT');
  revalidatePath(routes.app.settings(me.slug, 'members'));
  return ok(null);
}

export async function removeMember(raw: unknown): Promise<ActionResult<null>> {
  const parsed = parseInput(memberRemoveSchema, raw);
  if (!parsed.ok) return parsed.result;
  const v = parsed.data;
  const ctx = await loadAccessContext();
  const me = ctx?.memberships.find((m) => m.companyId === v.companyId);
  if (!me) return fail('NOT_FOUND');
  if (me.role !== 'owner') return fail('FORBIDDEN');
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('company_members')
    .update({ removed_at: new Date().toISOString() })
    .eq('id', v.memberId)
    .eq('company_id', v.companyId)
    .eq('version', v.baseVersion)
    .select('id')
    .maybeSingle();
  if (error) return dbFail('member.remove.failed', error, { companyId: v.companyId });
  if (!data) return fail('VERSION_CONFLICT');
  revalidatePath(routes.app.settings(me.slug, 'members'));
  return ok(null);
}

export async function revokeCompanyAccess(
  raw: unknown,
): Promise<ActionResult<{ revoked: number }>> {
  const parsed = parseInput(companyAccessRevokeSchema, raw);
  if (!parsed.ok) return parsed.result;
  const v = parsed.data;
  const ctx = await loadAccessContext();
  const member = ctx?.memberships.find((m) => m.companyId === v.companyId);
  if (!ctx || !member) return fail('NOT_FOUND');
  if (v.userId === ctx.userId) return fail('FORBIDDEN');
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('project_participants')
    .update({ revoked_at: new Date().toISOString() })
    .eq('company_id', v.companyId)
    .eq('user_id', v.userId)
    .in('role', ['customer', 'field'])
    .is('revoked_at', null)
    .select('project_id');
  if (error) return dbFail('participant.company_revoke.failed', error, { companyId: v.companyId });
  if (!data.length) return fail('NOT_FOUND');
  revalidatePath(routes.app.settings(member.slug, 'members'));
  for (const p of data) revalidateSettings(member.slug, p.project_id);
  return ok({ revoked: data.length });
}
