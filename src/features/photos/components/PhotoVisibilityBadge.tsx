import { useTranslations } from 'next-intl';
import { StatusBadge } from '@/shared/ui/status-badge';

export function PhotoVisibilityBadge({ isPublic }: { isPublic: boolean }) {
  const t = useTranslations('common.visibility');
  return isPublic ? (
    <StatusBadge status="public" label={t('public')} />
  ) : (
    <StatusBadge status="private" label={t('private')} />
  );
}
