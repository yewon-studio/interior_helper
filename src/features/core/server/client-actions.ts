'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createServerSupabase } from '@/shared/lib/supabase/server';
import { fail, ok, type ActionResult } from '@/shared/contracts/errors';
import { routes } from '@/shared/contracts/routes';
import { dbFail, formToObject, parseInput } from '@/shared/lib/action';
import {
  clientArchiveSchema,
  clientCreateSchema,
  clientLinkSchema,
  clientUnlinkSchema,
  clientUpdateSchema,
} from '../schema';
import { findMembershipBySlug, findProjectAccess, loadAccessContext } from './access';

async function staffOf(slug: string | undefined) {
  const ctx = await loadAccessContext();
  const m = ctx ? findMembershipBySlug(ctx.memberships, slug) : undefined;
  return ctx && m ? { ctx, m } : null;
}

export async function createClient(
  _prev: ActionResult<never> | null,
  form: FormData,
): Promise<ActionResult<never>> {
  const raw = formToObject(form);
  const staff = await staffOf(raw.companySlug);
  if (!staff) return fail('NOT_FOUND');
  const parsed = parseInput(clientCreateSchema, raw);
  if (!parsed.ok) return parsed.result;
  const v = parsed.data;
  const supabase = await createServerSupabase();
  const { error } = await supabase.from('clients').insert({
    id: v.id,
    company_id: staff.m.companyId,
    name: v.name,
    phone: v.phone,
    email: v.email,
    memo: v.memo,
    created_by: staff.ctx.userId,
  });
  if (error && error.code !== '23505')
    return dbFail('client.create.failed', error, { companyId: staff.m.companyId });
  if (error) {
    const { data: existing, error: readError } = await supabase
      .from('clients')
      .select('id')
      .eq('id', v.id)
      .eq('company_id', staff.m.companyId)
      .maybeSingle();
    if (readError)
      return dbFail('client.create.recheck_failed', readError, { companyId: staff.m.companyId });
    if (!existing) return fail('CONFLICT');
  }
  revalidatePath(routes.app.clients(staff.m.slug));
  redirect(routes.app.client(staff.m.slug, v.id));
}

export async function updateClient(
  _prev: ActionResult<{ version: number }> | null,
  form: FormData,
): Promise<ActionResult<{ version: number }>> {
  const raw = formToObject(form);
  const staff = await staffOf(raw.companySlug);
  if (!staff) return fail('NOT_FOUND');
  const parsed = parseInput(clientUpdateSchema, raw);
  if (!parsed.ok) return parsed.result;
  const v = parsed.data;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('clients')
    .update({ name: v.name, phone: v.phone, email: v.email, memo: v.memo })
    .eq('id', v.id)
    .eq('company_id', staff.m.companyId)
    .eq('version', v.baseVersion)
    .select('version')
    .maybeSingle();
  if (error) return dbFail('client.update.failed', error, { objectId: v.id });
  if (!data) return fail('VERSION_CONFLICT');
  revalidatePath(routes.app.client(staff.m.slug, v.id));
  revalidatePath(routes.app.clients(staff.m.slug));
  return ok({ version: data.version });
}

export async function linkClientProject(raw: unknown): Promise<ActionResult<null>> {
  const parsed = parseInput(clientLinkSchema, raw);
  if (!parsed.ok) return parsed.result;
  const v = parsed.data;
  const access = await findProjectAccess(v.projectId, ['editor']);
  if (!access) return fail('NOT_FOUND');
  const supabase = await createServerSupabase();
  const { data: client, error: readError } = await supabase
    .from('clients')
    .select('id, archived_at')
    .eq('id', v.clientId)
    .eq('company_id', access.companyId)
    .maybeSingle();
  if (readError) return dbFail('client.link.read_failed', readError, { objectId: v.clientId });
  if (!client) return fail('NOT_FOUND');
  if (client.archived_at) return fail('CONFLICT');
  const { error } = await supabase.from('client_projects').insert({
    company_id: access.companyId,
    client_id: v.clientId,
    project_id: v.projectId,
  });
  if (error) return dbFail('client.link.failed', error, { projectId: v.projectId });
  revalidatePath(routes.app.client(access.companySlug, v.clientId));
  return ok(null);
}

export async function unlinkClientProject(raw: unknown): Promise<ActionResult<null>> {
  const parsed = parseInput(clientUnlinkSchema, raw);
  if (!parsed.ok) return parsed.result;
  const v = parsed.data;
  const access = await findProjectAccess(v.projectId, ['editor']);
  if (!access) return fail('NOT_FOUND');
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('client_projects')
    .update({ archived_at: new Date().toISOString() })
    .eq('client_id', v.clientId)
    .eq('project_id', v.projectId)
    .eq('company_id', access.companyId)
    .is('archived_at', null)
    .select('id')
    .maybeSingle();
  if (error) return dbFail('client.unlink.failed', error, { projectId: v.projectId });
  if (!data) return fail('NOT_FOUND');
  revalidatePath(routes.app.client(access.companySlug, v.clientId));
  return ok(null);
}

export async function setClientArchived(
  slug: string,
  raw: unknown,
): Promise<ActionResult<{ version: number }>> {
  const staff = await staffOf(slug);
  if (!staff) return fail('NOT_FOUND');
  const parsed = parseInput(clientArchiveSchema, raw);
  if (!parsed.ok) return parsed.result;
  const v = parsed.data;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('clients')
    .update({ archived_at: v.archive ? new Date().toISOString() : null })
    .eq('id', v.clientId)
    .eq('company_id', staff.m.companyId)
    .eq('version', v.baseVersion)
    .select('version')
    .maybeSingle();
  if (error) return dbFail('client.archive.failed', error, { objectId: v.clientId });
  if (!data) return fail('VERSION_CONFLICT');
  revalidatePath(routes.app.client(staff.m.slug, v.clientId));
  revalidatePath(routes.app.clients(staff.m.slug));
  return ok({ version: data.version });
}
