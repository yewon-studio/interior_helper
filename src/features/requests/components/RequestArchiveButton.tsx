'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Archive, ArchiveRestore } from 'lucide-react';
import type { AppError } from '@/shared/contracts/errors';
import { ActionError } from '@/shared/ui/action-error';
import { Button } from '@/shared/ui/button';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { setRequestArchived } from '../server/actions';

export function RequestArchiveButton({
  projectId,
  requestId,
  version,
  archived,
}: {
  projectId: string;
  requestId: string;
  version: number;
  archived: boolean;
}) {
  const t = useTranslations();
  const router = useRouter();
  const [error, setError] = useState<AppError | null>(null);
  const [pending, startTransition] = useTransition();

  const run = async (next: boolean) => {
    const res = await setRequestArchived({
      projectId,
      requestId,
      baseVersion: version,
      archived: next,
    });
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setError(null);
    toast.success(next ? t('requests.toast.archived') : t('requests.toast.restored'));
    router.refresh();
  };

  return (
    <div className="flex flex-col items-start gap-2">
      {archived ? (
        <Button
          variant="outline"
          onClick={() => startTransition(() => run(false))}
          pending={pending}
          data-ui-key="request-restore"
        >
          <ArchiveRestore aria-hidden />
          {t('common.action.restore')}
        </Button>
      ) : (
        <ConfirmDialog
          trigger={
            <>
              <Archive aria-hidden />
              {t('common.action.archive')}
            </>
          }
          triggerSize="default"
          uiKey="request-archive"
          title={t('common.confirm.archive.title')}
          body={t('common.confirm.archive.body')}
          confirmLabel={t('common.action.archive')}
          onConfirm={() => run(true)}
        />
      )}
      <ActionError error={error} />
    </div>
  );
}
