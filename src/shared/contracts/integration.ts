import type { ActionResult } from './errors';
import type { DerivedFileKind, FileKind, MemberRole, ParticipantRole } from './domain';
import type { ScreenId } from './screens';

export interface AccessContext {
  userId: string;
  displayName: string;
  locale: 'ko' | 'en';
  memberships: { companyId: string; slug: string; name: string; role: MemberRole }[];
  participations: {
    projectId: string;
    companyId: string;
    role: ParticipantRole;
    canConfirm: boolean;
  }[];
  areas: ('app' | 'portal' | 'field')[];
}

export interface ProjectAccess {
  projectId: string;
  companyId: string;
  companySlug: string;
  as: 'editor' | 'customer' | 'field';
  canConfirm: boolean;
  preview?: boolean;
}

export interface AccessApi {
  getAccessContext(): Promise<AccessContext>;
  requireProjectAccess(projectId: string, allowed: ProjectAccess['as'][]): Promise<ProjectAccess>;
  requireCompanyStaff(companySlug: string): Promise<{ companyId: string; role: MemberRole }>;
}

export interface ProjectHeaderData {
  id: string;
  name: string;
  siteAddress: string;
  startDate: string | null;
  endDate: string | null;
  status: 'planned' | 'active' | 'on_hold' | 'completed';
  currentPhase: string;
}

export interface SummaryItem {
  kind: 'designs' | 'materials' | 'estimate_versions' | 'requests' | 'photos' | 'schedule_events';
  id: string;
  title: string;
  at: string;
  subtitleKey?: string;
  subtitleValues?: Record<string, string | number>;
  screenId: ScreenId;
  href: string;
  thumbnailFileId?: string;
}

export interface SummaryProvider {
  recent(projectId: string, viewer: ProjectAccess, limit?: number): Promise<SummaryItem[]>;
}
export interface NextScheduleProvider {
  next(projectId: string, viewer: ProjectAccess, limit?: number): Promise<SummaryItem[]>;
}
export interface DocumentsProvider {
  documents(projectId: string, viewer: ProjectAccess): Promise<SummaryItem[]>;
}

export interface NotificationTarget {
  title: string;
  href: string;
  screenId: ScreenId;
}
export type NotificationTargetResolver = (
  objectId: string,
  projectId: string,
  area: 'app' | 'portal' | 'field',
  companySlug: string,
) => Promise<NotificationTarget | null>;

export const NOTIFICATION_TARGET_OWNERS = {
  project_participants: 'A',
  designs: 'B',
  materials: 'B',
  estimate_versions: 'B',
  requests: 'C',
  photos: 'C',
  schedule_events: 'C',
} as const;

export interface UploadIntentInput {
  kind: Exclude<FileKind, DerivedFileKind>;
  projectId: string | null;
  companyId: string;
  fileName: string;
  sizeBytes: number;
  mime: string;
}
export interface UploadIntent {
  fileId: string;
  bucket: 'project-files';
  path: string;
  token: string;
}
export interface FinalizedFile {
  fileId: string;
  status: 'ready' | 'rejected';
  rejectReason?: 'type' | 'size' | 'corrupt' | 'pixels';
  width?: number;
  height?: number;
  thumbFileId?: string;
  capturedOn?: string;
}
export interface FilesApi {
  createUploadIntent(input: UploadIntentInput): Promise<ActionResult<UploadIntent>>;
  finalizeUpload(fileId: string): Promise<ActionResult<FinalizedFile>>;
}
