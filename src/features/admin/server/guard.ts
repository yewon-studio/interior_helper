import 'server-only';
import { cache } from 'react';
import { notFound, redirect } from 'next/navigation';
import { getSessionUserId } from '@/features/core/server/access';
import { routes } from '@/shared/contracts/routes';
import { createServerSupabase } from '@/shared/lib/supabase/server';

export const isPlatformAdmin = cache(async (): Promise<boolean> => {
  const userId = await getSessionUserId();
  if (!userId) return false;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('is_platform_admin');
  return !error && data === true;
});

export async function requirePlatformAdmin(): Promise<void> {
  const userId = await getSessionUserId();
  if (!userId) redirect(routes.admin.login());
  if (!(await isPlatformAdmin())) notFound();
}
