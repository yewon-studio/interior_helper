import 'server-only';

export const RECOVERY_PROOF_WINDOW_SEC = 10 * 60;
const CLOCK_SKEW_SEC = 60;
const RECOVERY_METHODS = new Set(['otp', 'recovery']);

export function hasRecoveryAmr(
  claims: { amr?: unknown } | null | undefined,
  nowSec: number,
  windowSec: number = RECOVERY_PROOF_WINDOW_SEC,
): boolean {
  const amr = claims?.amr;
  if (!Array.isArray(amr)) return false;
  return amr.some((e: unknown) => {
    if (!e || typeof e !== 'object') return false;
    const { method, timestamp } = e as { method?: unknown; timestamp?: unknown };
    if (typeof method !== 'string' || !RECOVERY_METHODS.has(method)) return false;
    if (typeof timestamp !== 'number' || !Number.isFinite(timestamp)) return false;
    return timestamp <= nowSec + CLOCK_SKEW_SEC && nowSec - timestamp <= windowSec;
  });
}

type ClaimsClient = { auth: { getClaims: () => Promise<{ data: unknown; error: unknown }> } };
type Claims = { sub?: string; email?: string; amr?: unknown };

export type RecoveryProof =
  | { status: 'ok'; userId: string; email: string }
  | { status: 'none' }
  | { status: 'denied'; userId: string };

export async function readRecoveryProof(
  supabase: ClaimsClient,
  nowSec: number = Math.floor(Date.now() / 1000),
): Promise<RecoveryProof> {
  const { data, error } = await supabase.auth.getClaims();
  const claims = (data as { claims?: Claims } | null)?.claims;
  if (error || !claims?.sub) return { status: 'none' };
  if (!claims.email || !hasRecoveryAmr(claims, nowSec))
    return { status: 'denied', userId: claims.sub };
  return { status: 'ok', userId: claims.sub, email: claims.email };
}
