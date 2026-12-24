'use server';
import { revalidatePath } from 'next/cache';
import { getAccessContext, requireProjectAccess } from '@/features/core';
import { fail, ok, type ActionResult } from '@/shared/contracts/errors';
import type { ProjectAccess } from '@/shared/contracts/integration';
import { routes } from '@/shared/contracts/routes';
import { createServerSupabase } from '@/shared/lib/supabase/server';
import {
  dbFail,
  explainZeroRow,
  nowIso,
  validationFail,
} from '@/features/requests/lib/action-helpers';
import {
  photoArchiveSchema,
  photoCommentSchema,
  photoCreateSchema,
  photoUpdateSchema,
  photoVisibilitySchema,
} from '../schema';

type Supabase = Awaited<ReturnType<typeof createServerSupabase>>;

async function zeroRowFailure(
  supabase: Supabase,
  projectId: string,
  photoId: string,
  fieldUserId: string | null,
): Promise<ActionResult<never>> {
  const { data } = await supabase
    .from('photos')
    .select('uploaded_by, archived_at')
    .eq('id', photoId)
    .eq('project_id', projectId)
    .maybeSingle();
  if (data && !data.archived_at && fieldUserId !== null && data.uploaded_by !== fieldUserId) {
    return fail('FORBIDDEN');
  }
  return explainZeroRow(data);
}

function revalidatePhotos(access: ProjectAccess, photoId?: string) {
  const { companySlug, projectId } = access;
  revalidatePath(routes.app.project(companySlug, projectId, 'photos'));
  revalidatePath(routes.portal.project(projectId, 'photos'));
  revalidatePath(routes.field.photos());
  if (photoId) {
    revalidatePath(routes.app.photo(companySlug, projectId, photoId));
    revalidatePath(routes.portal.photo(projectId, photoId));
  }
}

export async function createPhoto(raw: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = photoCreateSchema.safeParse(raw);
  if (!parsed.success) return validationFail(parsed.error);
  const input = parsed.data;
  const access = await requireProjectAccess(input.projectId, ['editor', 'field']);
  const ctx = await getAccessContext();
  const isEditor = access.as === 'editor';
  const supabase = await createServerSupabase();
  const { error } = await supabase.from('photos').insert({
    id: input.id,
    project_id: input.projectId,
    company_id: access.companyId,
    file_id: input.fileId,
    thumb_file_id: input.thumbFileId,
    phase: input.phase,
    captured_on: input.capturedOn,
    description: input.description,
    is_public: isEditor && input.isPublic,
    uploaded_by: ctx.userId,
    uploader_role: isEditor ? 'staff' : 'field',
  });
  if (error) {
    if (error.code === '23505') {
      const { data } = await supabase.from('photos').select('id').eq('id', input.id).maybeSingle();
      if (data) {
        return ok({ id: input.id });
      }
    }
    return dbFail('photo.create.failed', error, { projectId: input.projectId, objectId: input.id });
  }
  // 여러 장을 올릴 때 장마다 화면을 다시 그리지 않도록, 새로고침은 올리기가 끝난 뒤 화면이 한 번만 한다
  return ok({ id: input.id });
}

export async function updatePhoto(raw: unknown): Promise<ActionResult<{ version: number }>> {
  const parsed = photoUpdateSchema.safeParse(raw);
  if (!parsed.success) return validationFail(parsed.error);
  const { projectId, photoId, baseVersion, phase, capturedOn, description } = parsed.data;
  const access = await requireProjectAccess(projectId, ['editor', 'field']);
  const supabase = await createServerSupabase();
  let fieldUserId: string | null = null;
  if (access.as === 'field') {
    fieldUserId = (await getAccessContext()).userId;
    const { data: own } = await supabase
      .from('photos')
      .select('uploaded_by, archived_at')
      .eq('id', photoId)
      .eq('project_id', projectId)
      .maybeSingle();
    if (!own) return fail('NOT_FOUND');
    if (own.uploaded_by !== fieldUserId) return fail('FORBIDDEN');
    if (own.archived_at) return fail('CONFLICT');
  }
  let query = supabase
    .from('photos')
    .update({ phase, captured_on: capturedOn, description })
    .eq('id', photoId)
    .eq('project_id', projectId)
    .eq('version', baseVersion)
    .is('archived_at', null);
  if (fieldUserId !== null) query = query.eq('uploaded_by', fieldUserId);
  const { data, error } = await query.select('version').maybeSingle();
  if (error) return dbFail('photo.update.failed', error, { projectId, objectId: photoId });
  if (!data) return zeroRowFailure(supabase, projectId, photoId, fieldUserId);
  revalidatePhotos(access, photoId);
  return ok({ version: data.version });
}

export async function setPhotoPublic(raw: unknown): Promise<ActionResult<{ version: number }>> {
  const parsed = photoVisibilitySchema.safeParse(raw);
  if (!parsed.success) return validationFail(parsed.error);
  const { projectId, photoId, baseVersion, isPublic } = parsed.data;
  const access = await requireProjectAccess(projectId, ['editor']);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('photos')
    .update({ is_public: isPublic })
    .eq('id', photoId)
    .eq('project_id', projectId)
    .eq('version', baseVersion)
    .is('archived_at', null)
    .select('version')
    .maybeSingle();
  if (error) return dbFail('photo.visibility.failed', error, { projectId, objectId: photoId });
  if (!data) return zeroRowFailure(supabase, projectId, photoId, null);
  revalidatePhotos(access, photoId);
  return ok({ version: data.version });
}

export async function setPhotoArchived(raw: unknown): Promise<ActionResult<{ version: number }>> {
  const parsed = photoArchiveSchema.safeParse(raw);
  if (!parsed.success) return validationFail(parsed.error);
  const { projectId, photoId, baseVersion, archived } = parsed.data;
  const access = await requireProjectAccess(projectId, ['editor']);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('photos')
    .update({ archived_at: archived ? nowIso() : null })
    .eq('id', photoId)
    .eq('project_id', projectId)
    .eq('version', baseVersion)
    .select('version')
    .maybeSingle();
  if (error) return dbFail('photo.archive.failed', error, { projectId, objectId: photoId });
  if (!data) return fail('VERSION_CONFLICT');
  revalidatePhotos(access, photoId);
  return ok({ version: data.version });
}

export async function addPhotoComment(raw: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = photoCommentSchema.safeParse(raw);
  if (!parsed.success) return validationFail(parsed.error);
  const { id, projectId, photoId, body, threadOwner } = parsed.data;
  const access = await requireProjectAccess(projectId, ['editor', 'customer']);
  const ctx = await getAccessContext();
  if (access.as === 'customer' && threadOwner && threadOwner !== ctx.userId)
    return fail('FORBIDDEN');
  if (access.as === 'editor' && (!threadOwner || threadOwner === ctx.userId)) {
    return fail('VALIDATION_FAILED', { fieldErrors: { threadOwner: ['field.invalid'] } });
  }
  const supabase = await createServerSupabase();
  const { data: photo } = await supabase
    .from('photos')
    .select('id')
    .eq('id', photoId)
    .eq('project_id', projectId)
    .maybeSingle();
  if (!photo) return fail('NOT_FOUND');
  const { error } = await supabase.from('photo_comments').insert({
    id,
    photo_id: photoId,
    author_id: ctx.userId,
    thread_owner: access.as === 'customer' ? ctx.userId : threadOwner!,
    body,
  });
  if (error) {
    if (error.code === '23505') return ok({ id });
    return dbFail('photo.comment.failed', error, { projectId, objectId: photoId });
  }
  revalidatePhotos(access, photoId);
  return ok({ id });
}
