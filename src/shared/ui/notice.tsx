import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { CircleCheck, CircleX, Info, TriangleAlert } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { TONE_CLASS, type Tone } from '@/shared/ui/tone-badge';

const DEFAULT_ICON: Record<Tone, LucideIcon> = {
  neutral: Info,
  brand: Info,
  info: Info,
  positive: CircleCheck,
  caution: TriangleAlert,
  attention: TriangleAlert,
  critical: CircleX,
};

export function Notice({
  tone = 'info',
  icon,
  title,
  children,
  role,
  className,
  uiKey,
}: {
  tone?: Tone;
  icon?: LucideIcon | null;
  title?: ReactNode;
  children?: ReactNode;
  role?: 'status' | 'alert' | 'note';
  className?: string;
  uiKey?: string;
}) {
  const Icon = icon === null ? null : (icon ?? DEFAULT_ICON[tone]);
  return (
    <div
      role={role}
      data-tone={tone}
      data-ui-key={uiKey}
      className={cn(
        'flex items-start gap-2 rounded-md px-3 py-2 text-sm',
        TONE_CLASS[tone],
        className,
      )}
    >
      {Icon ? <Icon aria-hidden className="mt-0.5 size-4 shrink-0" /> : null}
      <div className="min-w-0">
        {title ? <p className="font-medium">{title}</p> : null}
        {children ? <div className={title ? 'mt-0.5' : undefined}>{children}</div> : null}
      </div>
    </div>
  );
}
