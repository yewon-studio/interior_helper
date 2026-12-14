import { useTranslations } from 'next-intl';
import type { RequestStatus } from '@/shared/contracts/domain';
import { StatusBadge } from '@/shared/ui/status-badge';

export function RequestStatusBadge({ status }: { status: RequestStatus }) {
  const t = useTranslations('requests.status');
  return <StatusBadge status={`request_${status}`} label={t(status)} />;
}
