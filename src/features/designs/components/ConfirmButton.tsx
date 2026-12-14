'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { CircleCheck, RefreshCw } from 'lucide-react';
import type { ConfirmState } from '@/shared/contracts/domain';
import type { AppError } from '@/shared/contracts/errors';
import { Button } from '@/shared/ui/button';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { Notice } from '@/shared/ui/notice';
import { useActionErrorText } from '@/shared/ui/action-error';
import { confirmTarget } from '@/features/designs/server/confirm-actions';
import type { ConfirmTargetType } from '@/features/designs/schema';
import { ConfirmStateBadge } from '@/features/designs/components/StateBadges';

export function ConfirmButton({
  projectId,
  targetType,
  targetId,
  revision,
  state,
  summary,
  confirmedLine,
}: {
  projectId: string;
  targetType: ConfirmTargetType;
  targetId: string;
  revision: number;
  state: ConfirmState;
  summary: string;
  confirmedLine?: string | null;
}) {
  const t = useTranslations(targetType);
  const tc = useTranslations('common');
  const actionText = useActionErrorText();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [failure, setFailure] = useState<AppError | null>(null);
  const key = targetType === 'designs' ? 'design' : 'material';

  if (state === 'confirmed') {
    return confirmedLine ? (
      <Notice tone="positive" icon={CircleCheck} role="status">
        <span data-ui-key={`${key}-confirmed-line`}>{confirmedLine}</span>
      </Notice>
    ) : null;
  }

  const run = () =>
    start(async () => {
      setFailure(null);
      const res = await confirmTarget({ projectId, targetType, targetId, revision });
      setOpen(false);
      if (!res.ok) {
        setFailure(res.error);
        if (res.error.code !== 'STALE_REVISION') toast.error(actionText(res.error));
        return;
      }
      toast.success(t('toast.confirmed'));
      router.refresh();
    });

  const label = state === 'needs_reconfirm' ? t('action.reconfirm') : t('action.confirm');

  return (
    <div className="flex flex-col gap-2">
      {state === 'needs_reconfirm' ? (
        <div className="flex flex-col items-start gap-2">
          <ConfirmStateBadge state="needs_reconfirm" label={t('confirmState.needs_reconfirm')} />
          <Notice tone="attention">{t('state.needsReconfirm')}</Notice>
        </div>
      ) : null}
      {failure?.code === 'STALE_REVISION' ? (
        <div role="alert" className="flex flex-wrap items-center gap-2">
          <Notice tone="caution">{t('confirm.stale')}</Notice>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setFailure(null);
              router.refresh();
            }}
            data-ui-key={`${key}-confirm-refresh`}
          >
            <RefreshCw aria-hidden />
            {tc('action.refresh')}
          </Button>
        </div>
      ) : null}
      <div>
        <Button
          onClick={() => setOpen(true)}
          disabled={pending}
          data-ui-key={`${key}-confirm-open`}
        >
          <CircleCheck aria-hidden />
          {label}
        </Button>
      </div>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        destructive={false}
        title={t('confirm.title')}
        body={
          <>
            <span className="text-foreground block font-medium">{summary}</span>
            <span className="mt-1 block">
              {targetType === 'designs' ? t('confirm.body', { no: revision }) : t('confirm.body')}
            </span>
          </>
        }
        confirmLabel={label}
        pending={pending}
        onConfirm={run}
        uiKey={`${key}-confirm-dialog`}
      />
    </div>
  );
}
