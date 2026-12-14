export const SNS_KINDS = ['instagram', 'youtube', 'blog', 'kakao', 'web'] as const;
export type SnsKind = (typeof SNS_KINDS)[number];
export const SNS_MAX = 5;

const PATTERNS: [Exclude<SnsKind, 'web'>, RegExp][] = [
  ['instagram', /^https:\/\/(www\.)?instagram\.com\/[\w.]+\/?(\?.*)?$/i],
  [
    'youtube',
    /^https:\/\/(www\.|m\.)?(youtube\.com\/(@|channel\/|c\/)[\w.-]+|youtu\.be\/[\w-]+)\/?(\?.*)?$/i,
  ],
  ['blog', /^https:\/\/(m\.)?blog\.naver\.com\/[\w-]+\/?(\?.*)?$/i],
  ['kakao', /^https:\/\/pf\.kakao\.com\/[\w-]+\/?(\?.*)?$/i],
];
const KNOWN_HOSTS = /(^|\.)(instagram\.com|youtube\.com|youtu\.be|blog\.naver\.com|kakao\.com)$/i;

export type SnsCheck =
  | { ok: true; kind: SnsKind; url: string }
  | { ok: false; error: 'insecure' | 'invalid' | 'tooLong' };

export function checkSns(raw: string): SnsCheck {
  let u = raw.trim();
  if (/^http:\/\//i.test(u)) return { ok: false, error: 'insecure' };
  if (!/^https:\/\//i.test(u)) u = `https://${u.replace(/^\/+/, '')}`;
  if (u.length > 300) return { ok: false, error: 'tooLong' };
  if (/\s/.test(u)) return { ok: false, error: 'invalid' };
  let host: string;
  try {
    host = new URL(u).hostname;
  } catch {
    return { ok: false, error: 'invalid' };
  }
  for (const [kind, re] of PATTERNS) if (re.test(u)) return { ok: true, kind, url: u };
  if (KNOWN_HOSTS.test(host)) return { ok: false, error: 'invalid' };
  if (!/\.[a-z]{2,}$/i.test(host)) return { ok: false, error: 'invalid' };
  return { ok: true, kind: 'web', url: u };
}

export function cleanSnsList(list: string[]): string[] {
  const out: string[] = [];
  for (const raw of list) {
    if (!raw.trim()) continue;
    const r = checkSns(raw);
    if (r.ok && !out.includes(r.url)) out.push(r.url);
  }
  return out.slice(0, SNS_MAX);
}
