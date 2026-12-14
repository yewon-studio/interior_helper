import type { RequestStatus } from '@/shared/contracts/domain';
import type { RequestTargetType } from './schema';

export interface RequestTarget {
  type: RequestTargetType;
  id: string;
  label: string | null;
}

export interface RequestListItem {
  id: string;
  title: string;
  status: RequestStatus;
  authorId: string;
  authorName: string | null;
  createdAt: string;
  lastActivityAt: string;
  hasReply: boolean;
  archived: boolean;
  target: RequestTarget | null;
}

export interface RequestListFilters {
  q: string;
  status: RequestStatus | null;
  archived: boolean;
  size: number;
}

export type RequestThreadKind = 'original' | 'correction' | 'reply';

export interface RequestThreadEntry {
  kind: RequestThreadKind;
  id: string;
  body: string;
  authorId: string;
  authorName: string | null;
  createdAt: string;
}

export interface RequestDetail {
  id: string;
  projectId: string;
  title: string;
  status: RequestStatus;
  version: number;
  authorId: string;
  authorName: string | null;
  createdAt: string;
  archivedAt: string | null;
  target: RequestTarget | null;
  entries: RequestThreadEntry[];
}
