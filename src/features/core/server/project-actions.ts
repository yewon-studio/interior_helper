'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createServerSupabase } from '@/shared/lib/supabase/server';
import { fail, ok, type ActionResult } from '@/shared/contracts/errors';
import { routes } from '@/shared/contracts/routes';
import { dbFail, formToObject, parseInput } from '@/shared/lib/action';
import {
  homeUpdateSchema,
  projectArchiveSchema,
  projectCreateSchema,
  projectUpdateSchema,
} from '../schema';
import { findMembershipBySlug, findProjectAccess, loadAccessContext } from './access';
import { getCreatePermission } from './create-permission-queries';

function revalidateProject(slug: string, projectId: string) {
  revalidatePath(routes.app.projects(slug));
  revalidatePath(routes.app.project(slug, projectId, 'overview'));
  revalidatePath(routes.app.project(slug, projectId, 'settings'));
  revalidatePath(routes.portal.projects());
  revalidatePath(routes.portal.project(projectId, 'home'));
}

export async function createProject(
  _prev: ActionResult<never> | null,
  form: FormData,
): Promise<ActionResult<never>> {
  const raw = formToObject(form);
  const ctx = await loadAccessContext();
  if (!ctx) return fail('UNAUTHENTICATED');
  const member = findMembershipBySlug(ctx.memberships, raw.companySlug);
  if (!member) return fail('NOT_FOUND');

  const parsed = parseInput(projectCreateSchema, raw);
  if (!parsed.ok) return parsed.result;
  const v = parsed.data;

  const permission = await getCreatePermission(member.companyId, member.role, ctx.userId);
  if (!permission.allowed) return fail('FORBIDDEN');

  const supabase = await createServerSupabase();
  const { error } = await supabase.from('projects').insert({
    id: v.id,
    company_id: member.companyId,
    name: v.name,
    site_address: v.siteAddress,
    start_date: v.startDate,
    end_date: v.endDate,
    status: v.status,
    created_by: ctx.userId,
  });
  if (error && error.code !== '23505') {
    return dbFail('project.create.failed', error, {
      userId: ctx.userId,
      companyId: member.companyId,
    });
  }
  if (error) {
    const { data: existing, error: readError } = await supabase
      .from('projects')
      .select('id')
      .eq('id', v.id)
      .eq('company_id', member.companyId)
      .maybeSingle();
    if (readError)
      return dbFail('project.create.recheck_failed', readError, {
        userId: ctx.userId,
        companyId: member.companyId,
      });
    if (!existing) return fail('CONFLICT');
  }
  revalidatePath(routes.app.projects(member.slug));
  redirect(routes.app.project(member.slug, v.id));
}

export async function updateProject(
  _prev: ActionResult<{ version: number }> | null,
  form: FormData,
): Promise<ActionResult<{ version: number }>> {
  const parsed = parseInput(projectUpdateSchema, formToObject(form));
  if (!parsed.ok) return parsed.result;
  const v = parsed.data;
  const access = await findProjectAccess(v.projectId, ['editor']);
  if (!access) return fail('NOT_FOUND');

  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('projects')
    .update({
      name: v.name,
      site_address: v.siteAddress,
      start_date: v.startDate,
      end_date: v.endDate,
      status: v.status,
      current_phase: v.currentPhase,
      is_public: v.isPublic,
    })
    .eq('id', v.projectId)
    .eq('version', v.baseVersion)
    .select('version')
    .maybeSingle();
  if (error) return dbFail('project.update.failed', error, { projectId: v.projectId });
  if (!data) return fail('VERSION_CONFLICT');
  revalidateProject(access.companySlug, v.projectId);
  return ok({ version: data.version });
}

export async function updateHome(raw: unknown): Promise<ActionResult<{ version: number }>> {
  const parsed = parseInput(homeUpdateSchema, raw);
  if (!parsed.ok) return parsed.result;
  const v = parsed.data;
  const access = await findProjectAccess(v.projectId, ['editor']);
  if (!access) return fail('NOT_FOUND');

  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('projects')
    .update({
      home_message: v.homeMessage,
      home_sections: v.homeSections,
      home_theme: v.homeTheme,
      page_images: v.pageImages,
      page_tone: v.pageTone,
      title_font: v.titleFont,
      title_weight: v.titleWeight,
    })
    .eq('id', v.projectId)
    .eq('version', v.baseVersion)
    .select('version')
    .maybeSingle();
  if (error) return dbFail('project.home.failed', error, { projectId: v.projectId });
  if (!data) return fail('VERSION_CONFLICT');
  revalidateProject(access.companySlug, v.projectId);
  return ok({ version: data.version });
}

export async function setProjectArchived(raw: unknown): Promise<ActionResult<{ version: number }>> {
  const parsed = parseInput(projectArchiveSchema, raw);
  if (!parsed.ok) return parsed.result;
  const v = parsed.data;
  const access = await findProjectAccess(v.projectId, ['editor']);
  if (!access) return fail('NOT_FOUND');

  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('projects')
    .update({ archived_at: v.archive ? new Date().toISOString() : null })
    .eq('id', v.projectId)
    .eq('version', v.baseVersion)
    .select('version')
    .maybeSingle();
  if (error) return dbFail('project.archive.failed', error, { projectId: v.projectId });
  if (!data) return fail('VERSION_CONFLICT');
  revalidateProject(access.companySlug, v.projectId);
  return ok({ version: data.version });
}
