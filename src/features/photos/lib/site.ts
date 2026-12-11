export interface FieldSite {
  projectId: string;
  name: string;
  siteAddress: string;
}

export type SitePick =
  | { kind: 'none' }
  | { kind: 'choose' }
  | { kind: 'selected'; site: FieldSite }
  | { kind: 'denied' };

export function pickSite(sites: FieldSite[], requested: string | null): SitePick {
  if (sites.length === 0) return { kind: 'none' };
  if (requested) {
    const site = sites.find((s) => s.projectId === requested);
    return site ? { kind: 'selected', site } : { kind: 'denied' };
  }
  if (sites.length === 1) return { kind: 'selected', site: sites[0]! };
  return { kind: 'choose' };
}
