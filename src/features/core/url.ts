export function withQuery(href: string, params: Record<string, string | undefined | null>): string {
  const [path, existing] = href.split('?');
  const qs = new URLSearchParams(existing ?? '');
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') qs.delete(k);
    else qs.set(k, v);
  }
  const s = qs.toString();
  return s ? `${path}?${s}` : (path ?? href);
}
