import type { FileImageSize } from './domain';
import type { FieldTab, PortalTab, ProjectTab } from './screens';

const enc = encodeURIComponent;

export const routes = {
  landing: () => '/',
  login: (next?: string) => (next ? `/login?next=${enc(next)}` : '/login'),
  signup: () => '/signup',
  invite: (token: string) => `/invite/${enc(token)}`,
  resetPassword: () => '/reset-password',
  changePassword: () => '/change-password',
  selectArea: () => '/select-area',
  authConfirm: () => '/auth/confirm',

  app: {
    home: (company: string) => `/app/${enc(company)}`,
    projects: (company: string, q?: { q?: string; status?: string }) => {
      const s = new URLSearchParams();
      if (q?.q) s.set('q', q.q);
      if (q?.status) s.set('status', q.status);
      const qs = s.toString();
      return `/app/${enc(company)}/projects${qs ? `?${qs}` : ''}`;
    },
    project: (company: string, project: string, tab: ProjectTab = 'overview') =>
      `/app/${enc(company)}/projects/${enc(project)}/${tab}`,
    design: (company: string, project: string, designId: string) =>
      `/app/${enc(company)}/projects/${enc(project)}/designs/${enc(designId)}`,
    material: (company: string, project: string, materialId: string) =>
      `/app/${enc(company)}/projects/${enc(project)}/materials/${enc(materialId)}`,
    materialEdit: (company: string, project: string, materialId: string) =>
      `/app/${enc(company)}/projects/${enc(project)}/materials/${enc(materialId)}/edit`,
    request: (company: string, project: string, requestId: string) =>
      `/app/${enc(company)}/projects/${enc(project)}/requests/${enc(requestId)}`,
    photo: (company: string, project: string, photoId: string) =>
      `/app/${enc(company)}/projects/${enc(project)}/photos/${enc(photoId)}`,
    scheduleEvent: (company: string, project: string, eventId: string) =>
      `/app/${enc(company)}/projects/${enc(project)}/schedule/${enc(eventId)}`,
    estimate: (company: string, project: string, estimateId: string, versionNo?: number) =>
      `/app/${enc(company)}/projects/${enc(project)}/estimates/${enc(estimateId)}${versionNo ? `?v=${versionNo}` : ''}`,
    clients: (company: string) => `/app/${enc(company)}/clients`,
    client: (company: string, clientId: string) => `/app/${enc(company)}/clients/${enc(clientId)}`,
    calendar: (company: string, month?: string) =>
      `/app/${enc(company)}/calendar${month ? `?month=${month}` : ''}`,
    history: (company: string) => `/app/${enc(company)}/history`,
    historyEvent: (company: string, eventId: string | number) =>
      `/app/${enc(company)}/history/${eventId}`,
    notifications: (company: string) => `/app/${enc(company)}/notifications`,
    customerPreview: (company: string, project: string) =>
      `/app/${enc(company)}/projects/${enc(project)}/customer-preview`,
    portfolioPreview: (company: string, workId?: string) =>
      `/portfolio-preview/${enc(company)}${workId ? `/works/${enc(workId)}` : ''}`,
    settings: (
      company: string,
      section: 'company' | 'members' | 'templates' | 'storage' | 'portfolio' = 'company',
    ) => `/app/${enc(company)}/settings/${section}`,
  },

  portal: {
    projects: () => '/portal/projects',
    project: (project: string, tab: PortalTab = 'home') =>
      `/portal/projects/${enc(project)}/${tab}`,
    design: (project: string, designId: string) =>
      `/portal/projects/${enc(project)}/designs/${enc(designId)}`,
    material: (project: string, materialId: string) =>
      `/portal/projects/${enc(project)}/materials/${enc(materialId)}`,
    request: (project: string, requestId: string) =>
      `/portal/projects/${enc(project)}/requests/${enc(requestId)}`,
    photo: (project: string, photoId: string) =>
      `/portal/projects/${enc(project)}/photos/${enc(photoId)}`,
    scheduleEvent: (project: string, eventId: string) =>
      `/portal/projects/${enc(project)}/schedule/${enc(eventId)}`,
    estimate: (project: string, estimateId: string, versionNo?: number) =>
      `/portal/projects/${enc(project)}/estimates/${enc(estimateId)}${versionNo ? `?v=${versionNo}` : ''}`,
    notifications: () => '/portal/notifications',
    previewExit: (project: string) => `/portal/preview-exit?project=${enc(project)}`,
  },

  field: {
    home: () => '/field',
    siteHome: (project: string) => `/field/sites/${enc(project)}`,
    site: (project: string, tab: FieldTab) => `/field/sites/${enc(project)}/${tab}`,
    photos: (project?: string, upload = false) => {
      const s = new URLSearchParams();
      if (project) s.set('project', project);
      if (upload) s.set('upload', '1');
      const qs = s.toString();
      return `/field/photos${qs ? `?${qs}` : ''}`;
    },
    photo: (photoId: string, project: string) =>
      `/field/photos/${enc(photoId)}?project=${enc(project)}`,
    notifications: () => '/field/notifications',
  },

  admin: {
    login: () => '/admin/login',
    dashboard: () => '/admin',
    companies: (q?: string) => (q ? `/admin/companies?q=${enc(q)}` : '/admin/companies'),
    company: (companyId: string) => `/admin/companies/${enc(companyId)}`,
    users: (q?: string) => (q ? `/admin/users?q=${enc(q)}` : '/admin/users'),
    settings: () => '/admin/settings',
    cleanup: () => '/admin/cleanup',
    audit: () => '/admin/audit',
  },

  portfolio: {
    home: (slug: string) => `/c/${enc(slug)}`,
    work: (slug: string, workId: string) => `/c/${enc(slug)}/works/${enc(workId)}`,
    my: (slug: string) => `/c/${enc(slug)}/my`,
  },

  legal: {
    terms: () => '/terms',
    privacy: () => '/privacy',
  },
  withdraw: () => '/account/withdraw',

  file: (fileId: string, opts?: { download?: boolean; size?: FileImageSize }) =>
    `/api/files/${enc(fileId)}${opts?.download ? '?download=1' : opts?.size ? `?size=${opts.size}` : ''}`,
  fileFinalize: (fileId: string) => `/api/files/${enc(fileId)}/finalize`,
} as const;

export function safeNext(next: string | null | undefined, fallback = '/select-area'): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\'))
    return fallback;
  return next;
}
