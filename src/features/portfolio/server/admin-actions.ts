'use server';
import { revalidatePath } from 'next/cache';
import { fail, ok, type ActionResult } from '@/shared/contracts/errors';
import { dbFail, parseInput } from '@/shared/lib/action';
import { routes } from '@/shared/contracts/routes';
import { createServerSupabase } from '@/shared/lib/supabase/server';
import { adminBusinessLockSchema, adminSiteNameSchema } from '../schema';

function refresh(companyId: string) {
  revalidatePath(routes.admin.company(companyId));
  revalidatePath('/c/[slug]', 'layout');
}

export async function setPortfolioSiteName(raw: unknown): Promise<ActionResult<void>> {
  const parsed = parseInput(adminSiteNameSchema, raw);
  if (!parsed.ok) return parsed.result;
  const { companyId, siteName } = parsed.data;
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc('admin_set_portfolio_site_name', {
    p_company: companyId,
    p_name: siteName,
  });
  if (error) return dbFail('portfolio.admin.site_name_failed', error, { companyId });
  refresh(companyId);
  return ok(undefined);
}

export async function setPortfolioBusinessLock(
  raw: unknown,
): Promise<ActionResult<{ lockedAt: string | null }>> {
  const parsed = parseInput(adminBusinessLockSchema, raw);
  if (!parsed.ok) return parsed.result;
  const { companyId, locked } = parsed.data;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('admin_set_portfolio_business_lock', {
    p_company: companyId,
    p_locked: locked,
  });
  if (error) return dbFail('portfolio.admin.business_lock_failed', error, { companyId });
  if (locked && !data) return fail('NOT_FOUND');
  refresh(companyId);
  return ok({ lockedAt: (data as string | null) ?? null });
}
