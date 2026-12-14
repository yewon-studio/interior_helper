import 'server-only';
import {
  NOTIFICATION_TARGET_OWNERS,
  type NotificationTargetResolver,
} from '@/shared/contracts/integration';
import { notificationTarget as designs } from '@/features/designs/server/notification-target';
import { notificationTarget as materials } from '@/features/materials/server/notification-target';
import { notificationTarget as estimateVersions } from '@/features/estimates/server/notification-target';
import { notificationTarget as requests } from '@/features/requests/server/notification-target';
import { notificationTarget as photos } from '@/features/photos/server/notification-target';
import { notificationTarget as scheduleEvents } from '@/features/schedule/server/notification-target';
import { participantTarget } from './participant-target';

export const NOTIFICATION_TARGETS: Record<
  keyof typeof NOTIFICATION_TARGET_OWNERS,
  NotificationTargetResolver
> = {
  project_participants: participantTarget,
  designs,
  materials,
  estimate_versions: estimateVersions,
  requests,
  photos,
  schedule_events: scheduleEvents,
};

export function resolverFor(objectType: string): NotificationTargetResolver | null {
  return objectType in NOTIFICATION_TARGETS
    ? NOTIFICATION_TARGETS[objectType as keyof typeof NOTIFICATION_TARGETS]
    : null;
}
