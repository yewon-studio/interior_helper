import { REQUEST_LIMITS } from '../schema';

export const AUTO_TITLE_LENGTH = 40;
export function autoTitle(body: string): string {
  const first =
    body
      .trim()
      .split(/\r?\n/)
      .find((l) => l.trim()) ?? '';
  const flat = first.replace(/\s+/g, ' ').trim();
  const chars = Array.from(flat);
  const short =
    chars.length > AUTO_TITLE_LENGTH ? `${chars.slice(0, AUTO_TITLE_LENGTH).join('')}…` : flat;
  return Array.from(short).slice(0, REQUEST_LIMITS.title).join('') || '메모';
}

export interface UnansweredSource {
  created_at: string;
  request_replies: { created_at: string }[];
  request_corrections: { created_at: string }[];
}

export function isUnanswered(r: UnansweredSource): boolean {
  const lastCustomer = [r.created_at, ...r.request_corrections.map((c) => c.created_at)].reduce(
    (a, b) => (b > a ? b : a),
  );
  return !r.request_replies.some((x) => x.created_at >= lastCustomer);
}
