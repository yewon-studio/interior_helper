'use client';
import { useState, useTransition, type ComponentProps, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/shared/ui/alert-dialog';
import { Button } from '@/shared/ui/button';
import { isConflictCode } from '@/shared/ui/action-error';
import type { ActionResult, AppError } from '@/shared/contracts/errors';

type ButtonVariant = ComponentProps<typeof Button>['variant'];
type ButtonSize = ComponentProps<typeof Button>['size'];

export type ConfirmDialogProps = {
  title: string;
  body: ReactNode;
  children?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  uiKey: string;
  destructive?: boolean;
  trigger?: ReactNode;
  triggerVariant?: ButtonVariant;
  triggerSize?: ButtonSize;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  action?: () => Promise<ActionResult<unknown>>;
  successMessage?: string;
  onSuccess?: (data: unknown) => void;
  onError?: (error: AppError) => void;
  onConfirm?: () => void | Promise<unknown>;
  pending?: boolean;
};

export function ConfirmDialog({
  title,
  body,
  children,
  confirmLabel,
  cancelLabel,
  uiKey,
  destructive = true,
  trigger,
  triggerVariant = 'outline',
  triggerSize = 'sm',
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  action,
  successMessage,
  onSuccess,
  onError,
  onConfirm,
  pending: externalPending = false,
}: ConfirmDialogProps) {
  const t = useTranslations();
  const router = useRouter();
  const [innerOpen, setInnerOpen] = useState(defaultOpen);
  const [running, start] = useTransition();
  const pending = running || externalPending;
  const controlled = controlledOpen !== undefined;
  const open = controlled ? controlledOpen : innerOpen;

  const setOpen = (next: boolean, force = false) => {
    if (!next && pending && !force) return;
    if (!controlled) setInnerOpen(next);
    onOpenChange?.(next);
  };

  const run = () => {
    if (action) {
      start(async () => {
        const res = await action();
        if (res.ok) {
          setOpen(false, true);
          if (successMessage) toast.success(successMessage);
          onSuccess?.(res.data);
          router.refresh();
          return;
        }
        if (onError) onError(res.error);
        else
          toast.error(t(`errors.${res.error.code}`), {
            description: res.error.ref
              ? t('common.state.errorRef', { ref: res.error.ref })
              : undefined,
          });
        if (isConflictCode(res.error.code)) router.refresh();
      });
      return;
    }
    const result = onConfirm?.();
    if (result instanceof Promise) {
      start(async () => {
        await result;
        if (!controlled) setInnerOpen(false);
      });
    } else if (!controlled) {
      setInnerOpen(false);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={(next) => setOpen(next)}>
      {trigger !== undefined ? (
        <AlertDialogTrigger
          render={<Button variant={triggerVariant} size={triggerSize} data-ui-key={uiKey} />}
        >
          {trigger}
        </AlertDialogTrigger>
      ) : null}
      <AlertDialogContent data-ui-key={trigger !== undefined ? `${uiKey}-dialog` : uiKey}>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription render={<div />}>{body}</AlertDialogDescription>
        </AlertDialogHeader>
        {children ? <div className="text-sm">{children}</div> : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending} data-ui-key={`${uiKey}-cancel`}>
            {cancelLabel ?? t('common.action.cancel')}
          </AlertDialogCancel>
          <Button
            variant={destructive ? 'destructive' : 'default'}
            onClick={run}
            pending={pending}
            data-ui-key={`${uiKey}-confirm`}
          >
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
