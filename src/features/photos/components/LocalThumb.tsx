'use client';
export function LocalThumb({ file, alt }: { file: File | undefined; alt: string }) {
  return (
    <span className="bg-muted size-12 shrink-0 overflow-hidden rounded-md border">
      {file && typeof URL.createObjectURL === 'function' ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={(el) => {
            if (!el) return;
            const u = URL.createObjectURL(file);
            el.src = u;
            return () => URL.revokeObjectURL(u);
          }}
          alt={alt}
          className="size-full object-cover"
          data-ui-key="photo-upload-thumb"
        />
      ) : null}
    </span>
  );
}
