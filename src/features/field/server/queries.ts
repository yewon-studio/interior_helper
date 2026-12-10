import 'server-only';
import { cache } from 'react';
import { createServerSupabase } from '@/shared/lib/supabase/server';
import {
  toAccessSettings,
  toDesign,
  toMaterial,
  toScheduleItem,
  toSiteCard,
  toSiteDetail,
} from '../lib/mappers';
import type {
  FieldAccessSettings,
  FieldDesign,
  FieldMaterial,
  FieldScheduleItem,
  FieldSiteCard,
  FieldSiteDetail,
} from '../types';

function queryFail(name: string, error: { code?: string }): never {
  throw new Error(`field.${name}:${error.code ?? 'unknown'}`);
}

export async function listFieldSiteCards(): Promise<FieldSiteCard[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('field_sites');
  if (error) queryFail('sites', error);
  return (data ?? []).map(toSiteCard);
}

export const getFieldSite = cache(async (projectId: string): Promise<FieldSiteDetail | null> => {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('field_site', { p_project: projectId });
  if (error) queryFail('site', error);
  const row = data?.[0];
  return row ? toSiteDetail(row) : null;
});

export async function listFieldSchedule(projectId: string): Promise<FieldScheduleItem[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('field_schedule', { p_project: projectId });
  if (error) queryFail('schedule', error);
  return (data ?? []).map(toScheduleItem);
}

export async function listFieldDesigns(projectId: string): Promise<FieldDesign[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('field_designs', { p_project: projectId });
  if (error) queryFail('designs', error);
  return (data ?? []).map(toDesign);
}

export async function listFieldMaterials(projectId: string): Promise<FieldMaterial[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('field_materials', { p_project: projectId });
  if (error) queryFail('materials', error);
  return (data ?? []).map(toMaterial);
}

export async function getFieldAccessSettings(projectId: string): Promise<FieldAccessSettings> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('project_field_settings')
    .select('show_schedule, show_designs, show_materials, photo_auto_public')
    .eq('project_id', projectId)
    .maybeSingle();
  if (error) queryFail('settings', error);
  return toAccessSettings(data);
}
