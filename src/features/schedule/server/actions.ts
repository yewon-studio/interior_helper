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
import { checkRelatedTarget } from './related';
import {
  scheduleArchiveSchema,
  scheduleCreateSchema,
  scheduleUpdateSchema,
  type ScheduleFormValues,
} from '../schema';

function revalidateSchedule(access: ProjectAccess, eventId?: string) {
  const { companySlug, projectId } = access;
  revalidatePath(routes.app.project(companySlug, projectId, 'schedule'));
  revalidatePath(routes.app.calendar(companySlug));
  revalidatePath(routes.portal.project(projectId, 'schedule'));
  revalidatePath(routes.app.project(companySlug, projectId, 'overview'));
  revalidatePath(routes.portal.project(projectId, 'home'));
  if (eventId) {
    revalidatePath(routes.app.scheduleEvent(companySlug, projectId, eventId));
    revalidatePath(routes.portal.scheduleEvent(projectId, eventId));
  }
}

async function relatedProblem(
  values: Pick<ScheduleFormValues, 'relatedType' | 'relatedId'>,
  companyId: string,
): Promise<ActionResult<never> | null> {
  if (!values.relatedType || !values.relatedId) return null;
  const result = await checkRelatedTarget(values.relatedType, values.relatedId, companyId);
  if (result === 'ok') return null;
  return fail('VALIDATION_FAILED', { fieldErrors: { relatedId: ['field.invalid'] } });
}

const toColumns = (v: ScheduleFormValues) => ({
  title: v.title,
  description: v.description,
  start_date: v.startDate,
  start_time: v.startTime,
  end_date: v.endDate,
  end_time: v.endTime,
  is_public: v.isPublic,
  ...(v.progress ? { progress: v.progress } : {}),
  related_type: v.relatedType,
  related_id: v.relatedId,
});

export async function createScheduleEvent(raw: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = scheduleCreateSchema.safeParse(raw);
  if (!parsed.success) return validationFail(parsed.error);
  const { id, projectId, ...values } = parsed.data;
  const access = await requireProjectAccess(projectId, ['editor']);
  const problem = await relatedProblem(values, access.companyId);
  if (problem) return problem;
  const ctx = await getAccessContext();
  const supabase = await createServerSupabase();
  const { error } = await supabase.from('schedule_events').insert({
    id,
    project_id: projectId,
    company_id: access.companyId,
    created_by: ctx.userId,
    ...toColumns(values),
  });
  if (error) {
    if (error.code === '23505') {
      const { data } = await supabase
        .from('schedule_events')
        .select('id')
        .eq('id', id)
        .maybeSingle();
      if (data) {
        revalidateSchedule(access, id);
        return ok({ id });
      }
    }
    return dbFail('schedule.create.failed', error, { projectId, objectId: id });
  }
  revalidateSchedule(access, id);
  return ok({ id });
}

export async function updateScheduleEvent(
  raw: unknown,
): Promise<ActionResult<{ version: number }>> {
  const parsed = scheduleUpdateSchema.safeParse(raw);
  if (!parsed.success) return validationFail(parsed.error);
  const { eventId, projectId, baseVersion, ...values } = parsed.data;
  const access = await requireProjectAccess(projectId, ['editor']);
  const problem = await relatedProblem(values, access.companyId);
  if (problem) return problem;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('schedule_events')
    .update(toColumns(values))
    .eq('id', eventId)
    .eq('project_id', projectId)
    .eq('version', baseVersion)
    .is('archived_at', null)
    .select('version')
    .maybeSingle();
  if (error) return dbFail('schedule.update.failed', error, { projectId, objectId: eventId });
  if (!data) {
    const { data: current } = await supabase
      .from('schedule_events')
      .select('archived_at')
      .eq('id', eventId)
      .eq('project_id', projectId)
      .maybeSingle();
    return explainZeroRow(current);
  }
  revalidateSchedule(access, eventId);
  return ok({ version: data.version });
}

export async function setScheduleEventArchived(
  raw: unknown,
): Promise<ActionResult<{ version: number }>> {
  const parsed = scheduleArchiveSchema.safeParse(raw);
  if (!parsed.success) return validationFail(parsed.error);
  const { eventId, projectId, baseVersion, archived } = parsed.data;
  const access = await requireProjectAccess(projectId, ['editor']);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('schedule_events')
    .update({ archived_at: archived ? nowIso() : null })
    .eq('id', eventId)
    .eq('project_id', projectId)
    .eq('version', baseVersion)
    .select('version')
    .maybeSingle();
  if (error) return dbFail('schedule.archive.failed', error, { projectId, objectId: eventId });
  if (!data) return fail('VERSION_CONFLICT');
  revalidateSchedule(access, eventId);
  return ok({ version: data.version });
}
