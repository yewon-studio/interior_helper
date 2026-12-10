'use client';
import { useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { MessageSquare } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/shared/ui/sheet';

export function MemoLayout({
  children,
  panel,
  count,
}: {
  children: ReactNode;
  panel: ReactNode;
  count: number;
}) {
  const t = useTranslations('requests');
  const [open, setOpen] = useState(false);
  return (
    <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0">{children}</div>
      <aside
        aria-label={t('memo.title')}
        className="bg-card hidden max-h-[calc(100svh-8rem)] min-w-0 flex-col gap-3 overflow-y-auto rounded-lg border p-4 lg:sticky lg:top-20 lg:flex"
        data-ui-key="item-memo-panel"
      >
        <h3 className="font-semibold">
          {t('memo.title')}
          <span className="text-muted-foreground text-meta ms-2 tabular-nums">{count}</span>
        </h3>
        {panel}
      </aside>
      <div className="h-14 lg:hidden" aria-hidden />
      <div
        className="pointer-events-none fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 flex justify-end p-4 md:bottom-0 lg:hidden"
        data-ui-key="item-memo-open-bar"
      >
        <Button
          className="pointer-events-auto h-12 rounded-full bg-(--chat-mine,var(--primary)) px-5 text-(--chat-mine-foreground,var(--primary-foreground)) shadow-lg"
          onClick={() => setOpen(true)}
          data-ui-key="item-memo-open"
          aria-haspopup="dialog"
        >
          <MessageSquare aria-hidden />
          {t('memo.open', { count })}
        </Button>
      </div>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          className="max-h-[62svh] overflow-y-auto rounded-t-[20px] lg:hidden"
          data-ui-key="item-memo-sheet"
        >
          <SheetHeader>
            <SheetTitle>{t('memo.title')}</SheetTitle>
          </SheetHeader>
          <div className="flex flex-col gap-3 px-4 pb-6">{open ? panel : null}</div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
