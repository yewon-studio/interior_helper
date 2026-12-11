import { Archive, LayoutGrid, MessageSquare, Star } from 'lucide-react';
import type { ConfirmState } from '@/shared/contracts/domain';
import { StatusBadge, type StatusKey } from '@/shared/ui/status-badge';
import { ToneBadge } from '@/shared/ui/tone-badge';

export const CONFIRM_STATUS = {
  none: 'unconfirmed',
  confirmed: 'confirmed',
  needs_reconfirm: 'needs_reconfirm',
} as const satisfies Record<ConfirmState, StatusKey>;

export function ConfirmStateBadge({ state, label }: { state: ConfirmState; label: string }) {
  return <StatusBadge status={CONFIRM_STATUS[state]} label={label} />;
}

export function VisibilityBadge({ isPublic, label }: { isPublic: boolean; label: string }) {
  return <StatusBadge status={isPublic ? 'public' : 'private'} label={label} />;
}

export function ArchivedBadge({ label }: { label: string }) {
  return (
    <ToneBadge tone="neutral" icon={Archive} data-status="archived">
      {label}
    </ToneBadge>
  );
}

export function SpaceBadge({ label }: { label: string }) {
  return (
    <ToneBadge tone="info" icon={LayoutGrid} data-status="space">
      {label}
    </ToneBadge>
  );
}

export function MemoCountBadge({ label }: { label: string }) {
  return (
    <ToneBadge
      tone="neutral"
      icon={MessageSquare}
      data-status="memo-count"
      data-ui-key="design-memo-count"
    >
      {label}
    </ToneBadge>
  );
}

export function MainBadge({ label }: { label: string }) {
  return (
    <ToneBadge tone="brand" icon={Star} data-status="main" data-ui-key="design-main-badge">
      {label}
    </ToneBadge>
  );
}
