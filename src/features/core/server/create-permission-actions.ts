'use server';
import { revalidatePath } from 'next/cache';
import { createServerSupabase } from '@/shared/lib/supabase/server';
import { fail, ok, type ActionResult } from '@/shared/contracts/errors';
import { routes } from '@/shared/contracts/routes';
import { dbFail, parseInput } from '@/shared/lib/action';
import {
  createPermissionDecideSchema,
  createPermissionRequestSchema,
  createPermissionSetSchema,
} from '../schema';
import { loadAccessContext } from './access';

async function memberOf(companyId: string) {
  const ctx = await loadAccessContext();
  const member = ctx?.memberships.find((m) => m.companyId === companyId);
  return ctx && member ? { ctx, member } : null;
}

function rpcFail(event: string, error: { code?: string; message?: string }, companyId: string) {
  if (error.message === 'forbidden') return fail('FORBIDDEN');
  if (error.message === 'already_allowed') return fail('CONFLICT');
  if (error.message === 'invalid_target') return fail('VALIDATION_FAILED');
  return dbFail(event, error, { companyId });
}

export async function requestProjectCreatePermission(
  raw: unknown,
): Promise<ActionResult<{ requestId: string }>> {
  const parsed = parseInput(createPermissionRequestSchema, raw);
  if (!parsed.ok) return parsed.result;
  const v = parsed.data;
  const found = await memberOf(v.companyId);
  if (!found) return fail('NOT_FOUND');
  if (found.member.role !== 'pm') return fail('FORBIDDEN');
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('request_project_create', {
    p_company: v.companyId,
    p_note: v.note,
  });
  if (error) return rpcFail('project_create_permission.request_failed', error, v.companyId);
  revalidatePath(routes.app.projects(found.member.slug));
  revalidatePath(routes.app.settings(found.member.slug, 'members'));
  return ok({ requestId: data });
}

export async function decideProjectCreatePermission(raw: unknown): Promise<ActionResult<null>> {
  const parsed = parseInput(createPermissionDecideSchema, raw);
  if (!parsed.ok) return parsed.result;
  const v = parsed.data;
  const found = await memberOf(v.companyId);
  if (!found) return fail('NOT_FOUND');
  if (found.member.role === 'pm') return fail('FORBIDDEN');
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc('decide_project_create_request', {
    p_request: v.requestId,
    p_approve: v.approve,
  });
  if (error) return rpcFail('project_create_permission.decide_failed', error, v.companyId);
  revalidatePath(routes.app.settings(found.member.slug, 'members'));
  return ok(null);
}

export async function setProjectCreatePermission(raw: unknown): Promise<ActionResult<null>> {
  const parsed = parseInput(createPermissionSetSchema, raw);
  if (!parsed.ok) return parsed.result;
  const v = parsed.data;
  const found = await memberOf(v.companyId);
  if (!found) return fail('NOT_FOUND');
  if (found.member.role === 'pm') return fail('FORBIDDEN');
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc('set_project_create_permission', {
    p_member: v.memberId,
    p_allowed: v.allowed,
  });
  if (error) return rpcFail('project_create_permission.set_failed', error, v.companyId);
  revalidatePath(routes.app.settings(found.member.slug, 'members'));
  return ok(null);
}
