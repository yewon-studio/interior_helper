import type { RelatedType, ScheduleProgress } from './schema';

export interface ScheduleEvent {
  id: string;
  projectId: string;
  title: string;
  description: string;
  startDate: string;
  startTime: string | null;
  endDate: string | null;
  endTime: string | null;
  isPublic: boolean;
  progress: ScheduleProgress;
  relatedType: RelatedType | null;
  relatedId: string | null;
  archived: boolean;
  version: number;
  createdAt: string;
}

export interface ScheduleEventWithProject extends ScheduleEvent {
  projectName: string;
}
