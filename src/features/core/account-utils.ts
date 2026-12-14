import { randomInt } from 'node:crypto';
import { RESERVED_SLUGS, SLUG_PATTERN } from '@/shared/contracts/domain';

const SLUG_ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789';

function randomSuffix(len: number, rnd: (max: number) => number = randomInt): string {
  let out = '';
  for (let i = 0; i < len; i++) out += SLUG_ALPHABET[rnd(SLUG_ALPHABET.length)];
  return out;
}

export function makeCompanySlug(email: string, rnd?: (max: number) => number): string {
  const local = (email.split('@')[0] ?? '').toLowerCase();
  let base = local
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30)
    .replace(/-+$/g, '');
  if (base.length < 2 || (RESERVED_SLUGS as readonly string[]).includes(base)) base = 'studio';
  const slug = `${base}-${randomSuffix(4, rnd)}`;
  return SLUG_PATTERN.test(slug) ? slug : `studio-${randomSuffix(4, rnd)}`;
}

const PW_UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const PW_LOWER = 'abcdefghijkmnopqrstuvwxyz';
const PW_DIGIT = '23456789';
const PW_ALL = PW_UPPER + PW_LOWER + PW_DIGIT;

export function makeTempPassword(rnd: (max: number) => number = randomInt): string {
  const pick = (set: string) => set[rnd(set.length)] ?? set[0]!;
  const chars = [pick(PW_UPPER), pick(PW_LOWER), pick(PW_DIGIT)];
  while (chars.length < 12) chars.push(pick(PW_ALL));
  for (let i = chars.length - 1; i > 0; i--) {
    const j = rnd(i + 1);
    [chars[i], chars[j]] = [chars[j]!, chars[i]!];
  }
  return chars.join('');
}

export const TEMP_PASSWORD_HOURS = 72;

export function tempPasswordExpiry(now = new Date()): string {
  return new Date(now.getTime() + TEMP_PASSWORD_HOURS * 60 * 60 * 1000).toISOString();
}

export function firstLoginState(
  profile: { must_change_password: boolean; temp_password_expires_at: string | null } | null,
  now = new Date(),
): 'ready' | 'must_change' | 'expired' {
  if (!profile?.must_change_password) return 'ready';
  if (profile.temp_password_expires_at && new Date(profile.temp_password_expires_at) <= now)
    return 'expired';
  return 'must_change';
}
