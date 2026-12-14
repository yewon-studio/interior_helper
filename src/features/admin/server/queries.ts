import 'server-only';
import { createServerSupabase } from '@/shared/lib/supabase/server';
import {
  toAuditRow,
  toCleanupCandidate,
  toCompanyRow,
  toDashboard,
  toMemberRow,
  toSiteSettings,
  toUserRow,
} from '../lib/mappers';
import type {
  AdminAuditRow,
  AdminCompanyRow,
  AdminDashboard,
  AdminMemberRow,
  AdminUserRow,
  CleanupCandidate,
  SiteSettings,
} from '../types';

export const ADMIN_PAGE_SIZE = 50;

const raise = (what: string, code?: string): never => {
  throw new Error(`admin.${what}:${code ?? 'unknown'}`);
};

export async function getDashboard(): Promise<AdminDashboard> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('admin_dashboard');
  if (error) raise('dashboard', error.code);
  return toDashboard(data?.[0]);
}

export async function listCompanies(q?: string, offset = 0): Promise<AdminCompanyRow[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('admin_companies', {
    p_search: q ?? '',
    p_limit: ADMIN_PAGE_SIZE,
    p_offset: offset,
  });
  if (error) raise('companies', error.code);
  return (data ?? []).map(toCompanyRow);
}

export async function getCompany(companyId: string): Promise<AdminCompanyRow | null> {
  const rows = await listCompanies();
  const hit = rows.find((r) => r.id === companyId);
  if (hit) return hit;
  for (let offset = ADMIN_PAGE_SIZE; ; offset += ADMIN_PAGE_SIZE) {
    const page = await listCompanies(undefined, offset);
    const found = page.find((r) => r.id === companyId);
    if (found || page.length < ADMIN_PAGE_SIZE) return found ?? null;
  }
}

export async function listCompanyMembers(companyId: string): Promise<AdminMemberRow[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('admin_company_members', { p_company: companyId });
  if (error) raise('members', error.code);
  return (data ?? []).map(toMemberRow);
}

export async function listUsers(q?: string, offset = 0): Promise<AdminUserRow[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('admin_users', {
    p_search: q ?? '',
    p_limit: ADMIN_PAGE_SIZE,
    p_offset: offset,
  });
  if (error) raise('users', error.code);
  return (data ?? []).map(toUserRow);
}

export async function getSiteSettings(): Promise<SiteSettings | null> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from('site_settings').select('*').maybeSingle();
  if (error) raise('settings', error.code);
  return toSiteSettings(data);
}

export async function listCleanupCandidates(): Promise<CleanupCandidate[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('admin_cleanup_candidates');
  if (error) raise('cleanup', error.code);
  return (data ?? []).map(toCleanupCandidate);
}

export async function listAudit(offset = 0): Promise<AdminAuditRow[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('admin_audit', {
    p_limit: ADMIN_PAGE_SIZE,
    p_offset: offset,
  });
  if (error) raise('audit', error.code);
  return (data ?? []).map(toAuditRow);
}
