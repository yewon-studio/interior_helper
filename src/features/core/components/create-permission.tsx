'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Check, Clock, KeyRound, X } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Switch } from '@/shared/ui/switch';
import { useActionErrorText } from '@/shared/ui/action-error';
import {
  decideProjectCreatePermission,
  requestProjectCreatePermission,
  setProjectCreatePermission,
} from '../server/create-permission-actions';
import { ProjectCreateSheet } from './project-forms';

export function ProjectCreateEntry({
  companySlug,
  companyId,
  allowed,
  pending,
}: {
  companySlug: string;
  companyId: string;
  allowed: boolean;
  pending: boolean;
}) {
  const t = useTranslations('projects');
  const router = useRouter();
  const errorText = useActionErrorText();
  const [busy, start] = useTransition();
  if (allowed) return <ProjectCreateSheet companySlug={companySlug} />;
  if (pending) {
    return (
      <span
        className="text-muted-foreground text-meta inline-flex items-center gap-1"
        data-ui-key="project-create-pending"
      >
        <Clock aria-hidden className="size-3.5" />
        {t('createPermission.pending')}
      </span>
    );
  }
  return (
    <Button
      variant="outline"
      disabled={busy}
      aria-busy={busy}
      data-ui-key="project-create-request"
      onClick={() =>
        start(async () => {
          const res = await requestProjectCreatePermission({ companyId, note: '' });
          if (!res.ok) {
            toast.error(errorText(res.error));
            return;
          }
          toast.success(t('createPermission.requested'));
          router.refresh();
        })
      }
    >
      <KeyRound aria-hidden />
      {t('createPermission.request')}
    </Button>
  );
}

export function CreatePermissionSwitch({
  companyId,
  memberId,
  allowed,
  name,
}: {
  companyId: string;
  memberId: string;
  allowed: boolean;
  name: string;
}) {
  const t = useTranslations('settings');
  const router = useRouter();
  const errorText = useActionErrorText();
  const [value, setValue] = useState(allowed);
  const [synced, setSynced] = useState(allowed);
  if (synced !== allowed) {
    setSynced(allowed);
    setValue(allowed);
  }
  const [busy, start] = useTransition();
  return (
    <span className="inline-flex items-center gap-2 text-sm">
      <Switch
        checked={value}
        disabled={busy}
        aria-label={t('members.createPermissionFor', { name })}
        data-ui-key="member-create-permission"
        onCheckedChange={(next) =>
          start(async () => {
            const res = await setProjectCreatePermission({ companyId, memberId, allowed: next });
            if (!res.ok) {
              toast.error(errorText(res.error));
              return;
            }
            setValue(next);
            toast.success(next ? t('toast.createPermissionOn') : t('toast.createPermissionOff'));
            router.refresh();
          })
        }
        className="data-unchecked:bg-muted-foreground/30 data-[size=default]:h-5 data-[size=default]:w-9"
      />
      <span aria-hidden className={value ? 'font-medium' : 'text-muted-foreground'}>
        {value ? t('members.createOn') : t('members.createOff')}
      </span>
    </span>
  );
}

export function CreateRequestDecision({
  companyId,
  requestId,
  name,
}: {
  companyId: string;
  requestId: string;
  name: string;
}) {
  const t = useTranslations('settings');
  const router = useRouter();
  const errorText = useActionErrorText();
  const [busy, start] = useTransition();
  const decide = (approve: boolean) =>
    start(async () => {
      const res = await decideProjectCreatePermission({ companyId, requestId, approve });
      if (!res.ok) {
        toast.error(errorText(res.error));
        return;
      }
      toast.success(approve ? t('toast.createRequestApproved') : t('toast.createRequestRejected'));
      router.refresh();
    });
  return (
    <span className="flex gap-1">
      <Button
        size="sm"
        disabled={busy}
        aria-label={t('createRequests.approveFor', { name })}
        data-ui-key="create-request-approve"
        onClick={() => decide(true)}
      >
        <Check aria-hidden />
        {t('createRequests.approve')}
      </Button>
      <Button
        size="sm"
        variant="ghost"
        disabled={busy}
        aria-label={t('createRequests.rejectFor', { name })}
        data-ui-key="create-request-reject"
        onClick={() => decide(false)}
      >
        <X aria-hidden />
        {t('createRequests.reject')}
      </Button>
    </span>
  );
}
