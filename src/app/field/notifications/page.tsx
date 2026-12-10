import { NotificationsView } from '@/features/core/components/notifications-view';
import { routes } from '@/shared/contracts/routes';

export default async function FieldNotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ cursor?: string; unavailable?: string }>;
}) {
  const sp = await searchParams;
  return (
    <NotificationsView
      area="field"
      slug=""
      screenId="FW-50"
      listHref={routes.field.notifications()}
      cursor={sp.cursor}
      unavailable={sp.unavailable === '1'}
    />
  );
}
