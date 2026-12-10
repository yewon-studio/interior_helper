export function encodeCursor(at: string, id: string): string {
  return Buffer.from(JSON.stringify([at, id]), 'utf8').toString('base64url');
}

const ISO = /^\d{4}-\d{2}-\d{2}T[\d:.]+(?:Z|[+-]\d{2}:?\d{2})$/;
const UUID = /^[0-9a-f-]{36}$/i;

export function decodeCursor(cursor: string | undefined): { at: string; id: string } | null {
  if (!cursor) return null;
  try {
    const v: unknown = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
    if (Array.isArray(v) && typeof v[0] === 'string' && typeof v[1] === 'string') {
      if (ISO.test(v[0]) && UUID.test(v[1])) return { at: v[0], id: v[1] };
    }
    return null;
  } catch (e) {
    void e;
    return null;
  }
}

export function sanitizeSearch(q: string | undefined): string {
  if (!q) return '';
  return q
    .replace(/[,()*%\\:"']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

export const kstDayStart = (ymd: string) => `${ymd}T00:00:00+09:00`;
export const kstDayEnd = (ymd: string) => `${ymd}T23:59:59.999+09:00`;
