import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/utils';

export function NativeSelect({ className, ...props }: ComponentProps<'select'>) {
  return (
    <select
      className={cn(
        'border-input bg-background focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:border-destructive h-8 w-full min-w-0 rounded-lg border px-2 text-sm outline-none focus-visible:ring-3 disabled:opacity-50',
        className,
      )}
      {...props}
    />
  );
}

export function NativeCheckbox({
  label,
  className,
  ...props
}: Omit<ComponentProps<'input'>, 'type'> & { label: string }) {
  return (
    <label
      className={cn('inline-flex min-h-6 cursor-pointer items-center gap-2 text-sm', className)}
    >
      <input type="checkbox" className="accent-primary size-4 cursor-pointer" {...props} />
      <span>{label}</span>
    </label>
  );
}
