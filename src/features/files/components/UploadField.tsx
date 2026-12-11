'use client';
import { useId, type ReactNode } from 'react';

export function UploadField({
  label,
  required,
  hint,
  error,
  fileName,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: ReactNode;
  error?: string;
  fileName?: string | null;
  children: ReactNode;
}) {
  const id = useId();
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null]
    .filter(Boolean)
    .join(' ');
  return (
    <div
      role="group"
      aria-labelledby={`${id}-label`}
      aria-describedby={describedBy || undefined}
      className="flex flex-col gap-1.5"
    >
      <span id={`${id}-label`} className="text-sm font-medium">
        {label}
        {required ? (
          <span aria-hidden className="text-destructive ms-0.5">
            *
          </span>
        ) : null}
      </span>
      {children}
      {fileName ? <p className="text-meta text-muted-foreground truncate">{fileName}</p> : null}
      {hint ? (
        <p id={`${id}-hint`} className="text-meta text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-meta text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
