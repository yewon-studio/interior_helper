'use client';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Copy } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { formatDateTime } from '@/shared/lib/dates';

export function OneTimeLinkDialog({
  link,
  expiresAt,
  title,
  description,
  onClose,
}: {
  link: string | null;
  expiresAt?: string;
  title: string;
  description: string;
  onClose: () => void;
}) {
  const t = useTranslations();
  const locale = useLocale() === 'en' ? 'en' : 'ko';
  const copy = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      toast.success(t('common.toast.copied'));
    } catch (e) {
      void e;
      toast.error(t('common.toast.copyFailed'));
    }
  };
  return (
    <Dialog open={link !== null} onOpenChange={(o) => (!o ? onClose() : undefined)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <label htmlFor="one-time-link" className="sr-only">
            {title}
          </label>
          <Input
            id="one-time-link"
            readOnly
            value={link ?? ''}
            onFocus={(e) => e.currentTarget.select()}
            className="font-mono text-xs"
          />
          {expiresAt ? (
            <p className="text-muted-foreground text-meta">
              {t('projects.invite.expiresAt', { datetime: formatDateTime(expiresAt, locale) })}
            </p>
          ) : null}
          <p className="text-meta text-tone-attention-fg">{t('projects.invite.closeWarning')}</p>
        </div>
        <DialogFooter>
          <Button onClick={copy} data-ui-key="one-time-link-copy">
            <Copy aria-hidden />
            {t('common.action.copyLink')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
