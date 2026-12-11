'use client';
import { useState, type DragEvent, type ElementType, type HTMLAttributes } from 'react';
import { cn } from '@/shared/lib/utils';

const IMAGE_EXT = /\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i;
const isImage = (f: File) => f.type.startsWith('image/') || IMAGE_EXT.test(f.name);
const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer.types).includes('Files');

export function FileDropArea({
  onFiles,
  disabled = false,
  imagesOnly = true,
  hint,
  as,
  className,
  children,
  ...rest
}: {
  onFiles: (files: FileList) => void;
  disabled?: boolean;
  imagesOnly?: boolean;
  hint?: string;
  as?: ElementType;
} & HTMLAttributes<HTMLElement>) {
  const Tag = as ?? 'div';
  const [over, setOver] = useState(false);

  const onDragOver = (e: DragEvent<HTMLElement>) => {
    if (disabled || !hasFiles(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    setOver(true);
  };
  const onDragLeave = (e: DragEvent<HTMLElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
  };
  const onDrop = (e: DragEvent<HTMLElement>) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    setOver(false);
    if (disabled) return;
    let list = e.dataTransfer.files;
    if (imagesOnly) {
      const keep = Array.from(list).filter(isImage);
      if (!keep.length) return;
      if (keep.length !== list.length) {
        try {
          const dt = new DataTransfer();
          keep.forEach((f) => dt.items.add(f));
          list = dt.files;
        } catch {
          // DataTransfer 미지원 브라우저: 거르지 않고 넘겨 받는 쪽에서 다시 검사
        }
      }
    }
    if (list.length) onFiles(list);
  };

  return (
    <Tag
      {...rest}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={cn('relative', className, over && 'border-ring bg-accent/50 ring-ring/40 ring-2')}
      data-drop-over={over ? 'true' : undefined}
    >
      {children}
      {over && hint ? (
        <p
          className="bg-background/80 pointer-events-none absolute inset-0 z-10 grid place-items-center rounded-[inherit] text-sm font-semibold"
          role="status"
        >
          {hint}
        </p>
      ) : null}
    </Tag>
  );
}
