import 'server-only';
import { createAdminSupabase } from '@/shared/lib/supabase/admin';
import { anonymizedEmail, NO_BAN, PERMANENT_BAN } from '../lib/anonymize';

export type AuthAdminResult = { ok: true } | { ok: false; code?: string };

export async function setLoginBlocked(userId: string, blocked: boolean): Promise<AuthAdminResult> {
  const { error } = await createAdminSupabase().auth.admin.updateUserById(userId, {
    ban_duration: blocked ? PERMANENT_BAN : NO_BAN,
  });
  return error ? { ok: false, code: error.code } : { ok: true };
}

export async function anonymizeAuthUser(userId: string): Promise<AuthAdminResult> {
  const { error } = await createAdminSupabase().auth.admin.updateUserById(userId, {
    email: anonymizedEmail(userId),
    email_confirm: true,
    user_metadata: { display_name: null },
    ban_duration: PERMANENT_BAN,
  });
  return error ? { ok: false, code: error.code } : { ok: true };
}

export async function createRecoveryToken(
  userId: string,
): Promise<{ ok: true; hashedToken: string } | { ok: false; code?: string }> {
  const admin = createAdminSupabase();
  const user = await admin.auth.admin.getUserById(userId);
  const email = user.data.user?.email;
  if (!email) return { ok: false, code: 'user_not_found' };
  const { data, error } = await admin.auth.admin.generateLink({ type: 'recovery', email });
  const hashedToken = data?.properties?.hashed_token;
  return error || !hashedToken ? { ok: false, code: error?.code } : { ok: true, hashedToken };
}

export async function removeStorageObjects(
  byBucket: Map<string, string[]>,
): Promise<AuthAdminResult> {
  const storage = createAdminSupabase().storage;
  for (const [bucket, paths] of byBucket) {
    const { error } = await storage.from(bucket).remove(paths);
    if (error) return { ok: false, code: error.name };
  }
  return { ok: true };
}
