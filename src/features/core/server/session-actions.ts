'use server';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createServerSupabase } from '@/shared/lib/supabase/server';
import { fail, ok, type ActionResult } from '@/shared/contracts/errors';
import { routes, safeNext } from '@/shared/contracts/routes';
import { LOGIN_RATE_LIMIT } from '@/shared/contracts/domain';
import { LOCALE_COOKIE } from '@/i18n/request';
import { clientIp, hitRateLimit } from '@/shared/lib/rate-limit';
import { formToObject, parseInput } from '@/shared/lib/action';
import { logger, newRef } from '@/shared/lib/logger';
import { changePasswordSchema, localeSchema, loginSchema, newPasswordSchema } from '../schema';
import { loadAccessContext, normalizeSlug } from './access';
import { parseViewer } from '@/features/portfolio/lib/viewer';
import { portfolioDestination } from '@/features/portfolio/server/viewer-queries';
import { getCompanyBasics } from './project-queries';
import { getPublicPortfolio } from '@/features/portfolio/server/public-queries';
import { readRecoveryProof } from './recovery-proof';
import { LAST_COMPANY_COOKIE } from '../constants';
import { firstLoginState } from '../account-utils';

const YEAR = 60 * 60 * 24 * 365;

export async function login(
  _prev: ActionResult<never> | null,
  form: FormData,
): Promise<ActionResult<never>> {
  const parsed = parseInput(loginSchema, formToObject(form));
  if (!parsed.ok) return parsed.result;
  const { email, password, next } = parsed.data;

  const ip = await clientIp();
  const byIp = hitRateLimit(`login:ip:${ip}`, LOGIN_RATE_LIMIT.perIpPer15Min, 15 * 60 * 1000);
  const byEmail = hitRateLimit(
    `login:email:${email}`,
    LOGIN_RATE_LIMIT.perEmailPer15Min,
    15 * 60 * 1000,
  );
  if (!byIp.ok || !byEmail.ok) return fail('RATE_LIMITED');

  const supabase = await createServerSupabase();
  const { data: signed, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return fail('UNAUTHENTICATED');

  const { data: profile } = await supabase
    .from('profiles')
    .select('locale, must_change_password, temp_password_expires_at')
    .eq('id', signed.user.id)
    .maybeSingle();

  const first = firstLoginState(profile ?? null);
  if (first === 'expired') {
    await supabase.auth.signOut();
    return fail('FORBIDDEN', { fieldErrors: { password: ['field.tempPasswordExpired'] } });
  }
  if (profile?.locale === 'ko' || profile?.locale === 'en') {
    (await cookies()).set(LOCALE_COOKIE, profile.locale, {
      sameSite: 'lax',
      path: '/',
      maxAge: YEAR,
    });
  }

  if (first === 'must_change') redirect(routes.changePassword());
  const site = /^\/c\/([^/?#]+)\/my$/.exec(next ?? '');
  const siteSlug = site ? normalizeSlug(site[1] ?? '') : null;
  if (siteSlug) {
    const { data: rel, error: relError } = await supabase.rpc('portfolio_viewer', {
      p_slug: siteSlug,
    });
    const viewer = relError ? null : parseViewer(rel);
    if (viewer && viewer.role !== 'guest') redirect(await portfolioDestination(viewer, siteSlug));
  }
  redirect(safeNext(next, routes.selectArea()));
}

const PUBLIC_SITE = /^\/c\/[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])(?:\/[A-Za-z0-9/_-]*)?$/;

async function afterLogoutHref(next: unknown): Promise<string> {
  const loggedOut = `${routes.login()}?loggedOut=1`;
  if (typeof next === 'string' && PUBLIC_SITE.test(next)) return next;
  const ctx = await loadAccessContext();
  if (!ctx) return loggedOut;
  const last = (await cookies()).get(LAST_COMPANY_COOKIE)?.value;
  let slug = ctx.memberships.find((m) => m.slug === last)?.slug ?? ctx.memberships[0]?.slug ?? null;
  if (!slug) {
    const companyId = ctx.participations.find((p) => p.role === 'customer')?.companyId;
    if (companyId) slug = (await getCompanyBasics(companyId))?.slug ?? null;
  }
  if (!slug) return loggedOut;
  return (await getPublicPortfolio(slug)) ? routes.portfolio.home(slug) : loggedOut;
}

export async function logout(raw?: unknown): Promise<void> {
  const next =
    raw && typeof raw === 'object' && 'next' in raw ? (raw as { next: unknown }).next : undefined;
  const href = await afterLogoutHref(next);
  const supabase = await createServerSupabase();
  await supabase.auth.signOut();
  redirect(href);
}

export async function chooseArea(area: 'app' | 'portal' | 'field', companySlug?: string) {
  const ctx = await loadAccessContext();
  if (!ctx) redirect(routes.login());
  if (area === 'app') {
    const m = ctx.memberships.find((x) => x.slug === companySlug) ?? ctx.memberships[0];
    if (!m) redirect(routes.selectArea());
    (await cookies()).set(LAST_COMPANY_COOKIE, m.slug, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: YEAR,
    });
    redirect(routes.app.home(m.slug));
  }
  if (area === 'portal' && ctx.areas.includes('portal')) redirect(routes.portal.projects());
  if (area === 'field' && ctx.areas.includes('field')) redirect(routes.field.photos());
  redirect(routes.selectArea());
}

export async function changePassword(
  _prev: ActionResult<null> | null,
  form: FormData,
): Promise<ActionResult<null>> {
  const parsed = parseInput(changePasswordSchema, formToObject(form));
  if (!parsed.ok) return parsed.result;
  const supabase = await createServerSupabase();
  const { data } = await supabase.auth.getUser();
  const email = data.user?.email;
  if (!data.user || !email) return fail('UNAUTHENTICATED');

  const limit = hitRateLimit(`pwchange:${data.user.id}`, 10, 15 * 60 * 1000);
  if (!limit.ok) return fail('RATE_LIMITED');

  const verify = await supabase.auth.signInWithPassword({
    email,
    password: parsed.data.currentPassword,
  });
  if (verify.error)
    return fail('VALIDATION_FAILED', { fieldErrors: { currentPassword: ['field.invalid'] } });

  const upd = await supabase.auth.updateUser({ password: parsed.data.password });
  if (upd.error) {
    const ref = newRef();
    logger.warn('auth.password_change.failed', { ref, userId: data.user.id, code: upd.error.code });
    return fail('VALIDATION_FAILED', { ref, fieldErrors: { password: ['field.passwordCommon'] } });
  }
  await supabase.auth.signOut({ scope: 'others' });
  return ok(null);
}

export async function resetPassword(
  _prev: ActionResult<never> | null,
  form: FormData,
): Promise<ActionResult<never>> {
  const parsed = parseInput(newPasswordSchema, formToObject(form));
  if (!parsed.ok) return parsed.result;
  const supabase = await createServerSupabase();
  const proof = await readRecoveryProof(supabase);
  if (proof.status === 'none') return fail('UNAUTHENTICATED');
  if (proof.status === 'denied') {
    logger.info('auth.password_reset.no_proof', { userId: proof.userId });
    return fail('FORBIDDEN');
  }

  const limit = hitRateLimit(`pwreset:${proof.userId}`, 5, 15 * 60 * 1000);
  if (!limit.ok) return fail('RATE_LIMITED');

  const upd = await supabase.auth.updateUser({ password: parsed.data.password });
  if (upd.error) {
    return fail('VALIDATION_FAILED', { fieldErrors: { password: ['field.passwordCommon'] } });
  }
  const relogin = await supabase.auth.signInWithPassword({
    email: proof.email,
    password: parsed.data.password,
  });
  if (relogin.error) {
    const ref = newRef();
    logger.warn('auth.password_reset.relogin_failed', { ref, userId: proof.userId });
    await supabase.auth.signOut({ scope: 'global' });
    redirect(`${routes.login()}?reset=1`);
  }
  await supabase.auth.signOut({ scope: 'others' });
  redirect(`${routes.selectArea()}?reset=1`);
}

export async function setLocale(raw: unknown): Promise<ActionResult<null>> {
  const parsed = parseInput(localeSchema, raw);
  if (!parsed.ok) return parsed.result;
  const { locale } = parsed.data;
  (await cookies()).set(LOCALE_COOKIE, locale, { sameSite: 'lax', path: '/', maxAge: YEAR });

  const supabase = await createServerSupabase();
  const { data } = await supabase.auth.getUser();
  if (data.user) {
    const { error } = await supabase.from('profiles').update({ locale }).eq('id', data.user.id);
    if (error)
      logger.warn('profile.locale.update_failed', { userId: data.user.id, dbCode: error.code });
  }
  revalidatePath('/', 'layout');
  return ok(null);
}
