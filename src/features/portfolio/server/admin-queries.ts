import 'server-only';
import { createServerSupabase } from '@/shared/lib/supabase/server';
import { parseAdminPortfolio, type AdminPortfolio } from '../lib/admin';

export async function getAdminCompanyPortfolio(companyId: string): Promise<AdminPortfolio | null> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('admin_company_portfolio', { p_company: companyId });
  if (error) return null;
  return parseAdminPortfolio(data);
}
