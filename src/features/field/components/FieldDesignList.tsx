import { useTranslations } from 'next-intl';
import { Download } from 'lucide-react';
import { routes } from '@/shared/contracts/routes';
import { FileImage } from '@/features/files/components/FileImage';
import type { SignedImages } from '@/features/files/server/signed-images';
import { ButtonLink } from '@/shared/ui/button-link';
import type { FieldDesign } from '../types';

export function FieldDesignList({
  designs,
  signed,
}: {
  designs: FieldDesign[];
  signed: SignedImages;
}) {
  return (
    <ul className="flex flex-col gap-4">
      {designs.map((d) => (
        <li key={d.id} data-key={d.id}>
          <DesignCard design={d} signed={signed} />
        </li>
      ))}
    </ul>
  );
}

function DesignCard({ design, signed }: { design: FieldDesign; signed: SignedImages }) {
  const t = useTranslations('field.design');
  return (
    <article className="bg-card flex flex-col gap-3 rounded-lg border p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-semibold wrap-anywhere">{design.title}</h2>
          <p className="text-muted-foreground text-meta">
            {t('version', { no: design.confirmedVersion })}
          </p>
        </div>
        {design.originalFileId ? (
          <ButtonLink
            href={routes.file(design.originalFileId, { download: true })}
            variant="outline"
            size="sm"
            prefetch={false}
            data-ui-key="field-design-download"
          >
            <Download className="size-4" aria-hidden />
            {t('download')}
          </ButtonLink>
        ) : null}
      </div>
      {design.description ? (
        <p className="text-sm wrap-anywhere whitespace-pre-line">{design.description}</p>
      ) : null}
      {design.previews.length > 0 ? (
        <ul className="grid grid-cols-2 gap-2 md:grid-cols-3">
          {design.previews.map((p) => (
            <li key={p.fileId}>
              <figure className="flex flex-col gap-1">
                <a href={routes.file(p.fileId)} target="_blank" rel="noopener">
                  <FileImage
                    fileId={p.fileId}
                    size="thumb"
                    signedSrc={signed[p.fileId]}
                    alt={p.label ?? design.title}
                    className="bg-muted aspect-[4/3] w-full rounded-md border object-contain"
                  />
                </a>
                {p.label ? <figcaption className="text-meta">{p.label}</figcaption> : null}
              </figure>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground text-sm">{t('noPreview')}</p>
      )}
    </article>
  );
}
