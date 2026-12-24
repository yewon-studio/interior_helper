import 'server-only';
import { createServerSupabase } from '@/shared/lib/supabase/server';
import type { FileKind } from '@/shared/contracts/domain';
import { logger } from '@/shared/lib/logger';
import { normalizeHomeSections } from '../home-sections';
import { normalizeHomeTheme } from '../home-theme';
import { normalizePageImages, normalizePageTone } from '../page-theme';

export async function getCompanySettings(companyId: string) {
  const supabase = await createServerSupabase();
  const [{ data: company }, { data: settings }] = await Promise.all([
    supabase
      .from('companies')
      .select('id, slug, name, logo_file_id, version')
      .eq('id', companyId)
      .maybeSingle(),
    supabase
      .from('company_settings')
      .select(
        'default_home_message, default_home_sections, default_home_theme, default_page_images, default_page_tone, version',
      )
      .eq('company_id', companyId)
      .maybeSingle(),
  ]);
  if (!company) return null;
  return {
    id: company.id,
    slug: company.slug,
    name: company.name,
    logoFileId: company.logo_file_id,
    version: company.version,
    defaultHomeMessage: settings?.default_home_message ?? '',
    defaultHomeSections: normalizeHomeSections(settings?.default_home_sections),
    defaultHomeTheme: normalizeHomeTheme(settings?.default_home_theme),
    defaultPageImages: normalizePageImages(settings?.default_page_images),
    defaultPageTone: normalizePageTone(settings?.default_page_tone),
    settingsVersion: settings?.version ?? 1,
  };
}

const STORAGE_SCAN_PAGE = 1000;
type StorageRow = { id: string; kind: FileKind; size_bytes: number };

export const STORAGE_LIMIT_BYTES = 1024 * 1024 * 1024;

export async function getStorageUsage(
  companyId: string,
): Promise<{ used: number; byKind: Partial<Record<FileKind, number>> } | null> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('company_storage_usage', { p_company: companyId });
  if (error) {
    logger.warn('storage.usage.failed', { companyId, dbCode: error.code });
    return null;
  }
  const byKind: Partial<Record<FileKind, number>> = {};
  let after: string | null = null;
  for (;;) {
    let query = supabase
      .from('files')
      .select('id, kind, size_bytes')
      .eq('company_id', companyId)
      .eq('status', 'ready')
      .order('id')
      .limit(STORAGE_SCAN_PAGE);
    if (after) query = query.gt('id', after);
    const { data: files }: { data: StorageRow[] | null } = await query;
    for (const f of files ?? []) byKind[f.kind] = (byKind[f.kind] ?? 0) + f.size_bytes;
    if (!files?.length) break;
    after = files[files.length - 1]!.id;
  }
  return { used: Number(data ?? 0), byKind };
}
