'use server';
import { revalidatePath } from 'next/cache';
import { requireProjectAccess } from '@/features/core';
import { fail, ok, type ActionResult } from '@/shared/contracts/errors';
import type { ProjectAccess } from '@/shared/contracts/integration';
import { routes } from '@/shared/contracts/routes';
import { createServerSupabase } from '@/shared/lib/supabase/server';
import {
  designArchiveSchema,
  designCreateSchema,
  designMainSchema,
  designMoveSchema,
  designSpaceMoveSchema,
  designPreviewAddSchema,
  designPreviewArchiveSchema,
  designPublishSchema,
  designUpdateSchema,
  designVersionAddSchema,
} from '@/features/designs/schema';
import { dbFail, explainNoRow, invalid } from '@/features/designs/server/result';
import { groupBySpace, moveSpace, moveWithinSpace } from '@/features/designs/lib/order';

type Supabase = Awaited<ReturnType<typeof createServerSupabase>>;

function lockedDesign(supabase: Supabase, projectId: string, id: string) {
  return supabase
    .from('designs')
    .select('version, archived_at')
    .eq('id', id)
    .eq('project_id', projectId)
    .maybeSingle();
}

function revalidateDesign(access: ProjectAccess, designId?: string) {
  const { companySlug: c, projectId: p } = access;
  revalidatePath(routes.app.project(c, p, 'designs'));
  revalidatePath(routes.portal.project(p, 'designs'));
  if (designId) {
    revalidatePath(routes.app.design(c, p, designId));
    revalidatePath(routes.portal.design(p, designId));
  }
}

export async function createDesign(raw: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = designCreateSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const { projectId, title, description, note, isPublic, fileId, space } = parsed.data;
  const access = await requireProjectAccess(projectId, ['editor']);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('create_design', {
    p_project: projectId,
    p_title: title,
    p_description: description,
    p_file: fileId,
    p_note: note,
    p_is_public: isPublic,
  });
  if (error) return dbFail('design.create.failed', error, { projectId });
  if (space) {
    const { error: spaceError } = await supabase
      .from('designs')
      .update({ space })
      .eq('id', data)
      .eq('project_id', projectId);
    if (spaceError) dbFail('design.create.space_failed', spaceError, { projectId, objectId: data });
  }
  revalidateDesign(access, data);
  return ok({ id: data });
}

export async function addDesignVersion(
  raw: unknown,
): Promise<ActionResult<{ versionId: string; reconfirm: boolean }>> {
  const parsed = designVersionAddSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const { projectId, designId, note, fileId } = parsed.data;
  const access = await requireProjectAccess(projectId, ['editor']);
  const supabase = await createServerSupabase();
  const { data: before, error: beforeError } = await supabase
    .from('designs')
    .select('archived_at')
    .eq('id', designId)
    .eq('project_id', projectId)
    .maybeSingle();
  if (beforeError)
    return dbFail('design.version.lookup_failed', beforeError, { projectId, objectId: designId });
  if (!before) return fail('NOT_FOUND');
  if (before.archived_at) return fail('CONFLICT');
  const { data, error } = await supabase.rpc('add_design_version', {
    p_design: designId,
    p_file: fileId,
    p_note: note,
  });
  if (error) return dbFail('design.version.failed', error, { projectId, objectId: designId });
  revalidateDesign(access, designId);
  return ok({ versionId: data, reconfirm: await reconfirmedBy(supabase, designId, data) });
}

async function reconfirmedBy(supabase: Supabase, designId: string, versionId: string) {
  const { data: version, error: vError } = await supabase
    .from('design_versions')
    .select('version_no')
    .eq('id', versionId)
    .maybeSingle();
  if (vError || !version) {
    if (vError) dbFail('design.version.reconfirm_lookup_failed', vError, { objectId: designId });
    return false;
  }
  const { data: invalidated, error: cError } = await supabase
    .from('confirmations')
    .select('id')
    .eq('target_type', 'designs')
    .eq('target_id', designId)
    .eq('target_revision', version.version_no - 1)
    .eq('invalidated_reason', 'new_version')
    .not('invalidated_at', 'is', null)
    .maybeSingle();
  if (cError) {
    dbFail('design.version.reconfirm_lookup_failed', cError, { objectId: designId });
    return false;
  }
  return !!invalidated;
}

export async function updateDesign(raw: unknown): Promise<ActionResult<{ version: number }>> {
  const parsed = designUpdateSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const { projectId, id, baseVersion, title, description, space } = parsed.data;
  const access = await requireProjectAccess(projectId, ['editor']);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('designs')
    .update(space === undefined ? { title, description } : { title, description, space })
    .eq('id', id)
    .eq('project_id', projectId)
    .eq('version', baseVersion)
    .is('archived_at', null)
    .select('version')
    .maybeSingle();
  if (error) return dbFail('design.update.failed', error, { projectId, objectId: id });
  if (!data)
    return explainNoRow(lockedDesign(supabase, projectId, id), baseVersion, {
      rejectArchived: true,
      msg: 'design.update.recheck_failed',
      fields: { projectId, objectId: id },
    });
  revalidateDesign(access, id);
  return ok({ version: data.version });
}

export async function setDesignPublic(raw: unknown): Promise<ActionResult<{ version: number }>> {
  const parsed = designPublishSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const { projectId, id, baseVersion, isPublic } = parsed.data;
  const access = await requireProjectAccess(projectId, ['editor']);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('designs')
    .update({ is_public: isPublic })
    .eq('id', id)
    .eq('project_id', projectId)
    .eq('version', baseVersion)
    .is('archived_at', null)
    .select('version')
    .maybeSingle();
  if (error) return dbFail('design.publish.failed', error, { projectId, objectId: id });
  if (!data)
    return explainNoRow(lockedDesign(supabase, projectId, id), baseVersion, {
      rejectArchived: true,
      msg: 'design.publish.recheck_failed',
      fields: { projectId, objectId: id },
    });
  revalidateDesign(access, id);
  return ok({ version: data.version });
}

export async function setDesignArchived(raw: unknown): Promise<ActionResult<{ version: number }>> {
  const parsed = designArchiveSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const { projectId, id, baseVersion, archived } = parsed.data;
  const access = await requireProjectAccess(projectId, ['editor']);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('designs')
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq('id', id)
    .eq('project_id', projectId)
    .eq('version', baseVersion)
    .select('version')
    .maybeSingle();
  if (error) return dbFail('design.archive.failed', error, { projectId, objectId: id });
  if (!data)
    return explainNoRow(lockedDesign(supabase, projectId, id), baseVersion, {
      rejectArchived: false,
      msg: 'design.archive.recheck_failed',
      fields: { projectId, objectId: id },
    });
  revalidateDesign(access, id);
  return ok({ version: data.version });
}

export async function addDesignPreview(raw: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = designPreviewAddSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const { projectId, designId, id, fileId, label, designVersionId, pdfPage } = parsed.data;
  const access = await requireProjectAccess(projectId, ['editor']);
  const supabase = await createServerSupabase();
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) return fail('UNAUTHENTICATED');
  const { data: design, error: designError } = await supabase
    .from('designs')
    .select('id, archived_at')
    .eq('id', designId)
    .eq('project_id', projectId)
    .maybeSingle();
  if (designError) return dbFail('design.preview.lookup_failed', designError, { projectId });
  if (!design) return fail('NOT_FOUND');
  if (design.archived_at) return fail('CONFLICT');
  const { error } = await supabase.from('design_previews').insert({
    id,
    design_id: designId,
    company_id: access.companyId,
    project_id: projectId,
    design_version_id: designVersionId,
    file_id: fileId,
    label,
    pdf_page: pdfPage,
    created_by: user.user.id,
  });
  if (error) {
    if (error.code === '23505') {
      const { data: existing } = await supabase
        .from('design_previews')
        .select('id')
        .eq('id', id)
        .eq('design_id', designId)
        .maybeSingle();
      if (existing) return ok({ id });
    }
    return dbFail('design.preview.failed', error, { projectId, objectId: designId });
  }
  revalidateDesign(access, designId);
  return ok({ id });
}

export async function archiveDesignPreview(raw: unknown): Promise<ActionResult> {
  const parsed = designPreviewArchiveSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const { projectId, designId, id } = parsed.data;
  const access = await requireProjectAccess(projectId, ['editor']);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('design_previews')
    .update({ archived_at: new Date().toISOString() })
    .eq('id', id)
    .eq('design_id', designId)
    .eq('project_id', projectId)
    .is('archived_at', null)
    .select('id')
    .maybeSingle();
  if (error) return dbFail('design.preview.archive_failed', error, { projectId, objectId: id });
  if (!data) return fail('NOT_FOUND');
  revalidateDesign(access, designId);
  return ok(undefined);
}

export async function setMainDesign(raw: unknown): Promise<ActionResult<null>> {
  const parsed = designMainSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const { projectId, id } = parsed.data;
  const access = await requireProjectAccess(projectId, ['editor']);
  const supabase = await createServerSupabase();
  const { data: design } = await lockedDesign(supabase, projectId, id);
  if (!design) return fail('NOT_FOUND');
  if (design.archived_at) return fail('CONFLICT');
  const { error } = await supabase.rpc('set_main_design', { p_design: id });
  if (error) return dbFail('design.main.failed', error, { projectId, objectId: id });
  revalidateDesign(access, id);
  return ok(null);
}

async function loadOrderGroups(
  supabase: Awaited<ReturnType<typeof createServerSupabase>>,
  projectId: string,
) {
  const { data, error } = await supabase
    .from('designs')
    .select('id, space, is_main')
    .eq('project_id', projectId)
    .is('archived_at', null)
    .order('sort_order', { ascending: true })
    .order('updated_at', { ascending: false })
    .order('id', { ascending: false });
  if (error) return { error };
  return {
    groups: groupBySpace(
      (data ?? []).map((r) => ({ id: r.id, space: r.space, isMain: r.is_main })),
    ),
  };
}

export async function moveDesign(raw: unknown): Promise<ActionResult<null>> {
  const parsed = designMoveSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const { projectId, id, direction } = parsed.data;
  const access = await requireProjectAccess(projectId, ['editor']);
  const supabase = await createServerSupabase();
  const loaded = await loadOrderGroups(supabase, projectId);
  if (loaded.error) return dbFail('design.move.list_failed', loaded.error, { projectId });
  const ids = moveWithinSpace(loaded.groups, id, direction);
  if (ids === 'missing') return fail('NOT_FOUND');
  if (ids === 'edge') return ok(null);
  const { error } = await supabase.rpc('reorder_designs', { p_project: projectId, p_ids: ids });
  if (error) return dbFail('design.move.failed', error, { projectId, objectId: id });
  revalidateDesign(access);
  return ok(null);
}

export async function moveDesignSpace(raw: unknown): Promise<ActionResult<null>> {
  const parsed = designSpaceMoveSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const { projectId, space, direction } = parsed.data;
  const access = await requireProjectAccess(projectId, ['editor']);
  const supabase = await createServerSupabase();
  const loaded = await loadOrderGroups(supabase, projectId);
  if (loaded.error) return dbFail('design.move_space.list_failed', loaded.error, { projectId });
  const ids = moveSpace(loaded.groups, space, direction);
  if (ids === 'missing') return fail('NOT_FOUND');
  if (ids === 'edge') return ok(null);
  const { error } = await supabase.rpc('reorder_designs', { p_project: projectId, p_ids: ids });
  if (error) return dbFail('design.move_space.failed', error, { projectId });
  revalidateDesign(access);
  return ok(null);
}
