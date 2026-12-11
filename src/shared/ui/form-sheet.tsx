'use client';
import { useState, type ComponentProps, type ReactElement, type ReactNode } from 'react';
import { XIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from '@/shared/ui/sheet';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/lib/utils';

type ButtonVariant = ComponentProps<typeof Button>['variant'];
type ButtonSize = ComponentProps<typeof Button>['size'];

export type FormSheetProps = {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  triggerLabel?: ReactNode;
  triggerVariant?: ButtonVariant;
  triggerSize?: ButtonSize;
  triggerIcon?: ReactNode;
  trigger?: ReactElement;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  busy?: boolean;
  uiKey?: string;
  closeLabel?: string;
  className?: string;
  wide?: boolean;
};

export function FormSheet({
  title,
  description,
  children,
  footer,
  triggerLabel,
  triggerVariant = 'default',
  triggerSize,
  triggerIcon,
  trigger,
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  busy = false,
  uiKey,
  closeLabel,
  className,
  wide = false,
}: FormSheetProps) {
  const t = useTranslations('common');
  const [innerOpen, setInnerOpen] = useState(defaultOpen);
  const open = controlledOpen ?? innerOpen;
  const setOpen = (next: boolean) => {
    if (!next && busy) return;
    if (controlledOpen === undefined) setInnerOpen(next);
    onOpenChange?.(next);
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      {trigger ? (
        <SheetTrigger render={trigger} />
      ) : triggerLabel !== undefined ? (
        <SheetTrigger
          render={
            <Button
              variant={triggerVariant}
              size={triggerSize}
              data-ui-key={uiKey ? `${uiKey}-open` : undefined}
            />
          }
        >
          {triggerIcon}
          {triggerLabel}
        </SheetTrigger>
      ) : null}
      <SheetContent
        side="right"
        showCloseButton={false}
        data-ui-key={uiKey}
        className={cn(
          'bg-card gap-0 data-[side=right]:w-full data-[side=right]:max-w-none data-[side=right]:sm:max-w-lg',
          wide && 'data-[side=right]:sm:max-w-none',
          className,
        )}
      >
        <div className="flex items-start justify-between gap-3 border-b px-4 py-4 sm:px-6">
          <div className="min-w-0">
            <SheetTitle className="text-lg font-semibold">{title}</SheetTitle>
            {description ? (
              <SheetDescription render={<div />} className="text-meta mt-1">
                {description}
              </SheetDescription>
            ) : null}
          </div>
          <SheetClose
            disabled={busy}
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={closeLabel ?? t('action.close')}
                data-ui-key={uiKey ? `${uiKey}-close` : undefined}
              />
            }
          >
            <XIcon aria-hidden />
          </SheetClose>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
          {wide ? <div className="mx-auto w-full max-w-[880px]">{children}</div> : children}
        </div>
        {footer ? (
          <div className="border-t px-4 py-3 sm:px-6">
            <div
              className={cn(
                'flex flex-wrap justify-end gap-2',
                wide && 'mx-auto w-full max-w-[880px]',
              )}
            >
              {footer}
            </div>
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
