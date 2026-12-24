import { useTranslations } from 'next-intl';
import { FileImage } from '@/features/files/components/FileImage';
import type { SignedImages } from '@/features/files/server/signed-images';
import type { FieldMaterial } from '../types';

export function FieldMaterialList({
  materials,
  signed,
}: {
  materials: FieldMaterial[];
  signed: SignedImages;
}) {
  return (
    <ul className="bg-card divide-y rounded-lg border">
      {materials.map((m) => (
        <li key={m.id} data-key={m.id}>
          <MaterialRow material={m} signed={signed} />
        </li>
      ))}
    </ul>
  );
}

function MaterialRow({ material: m, signed }: { material: FieldMaterial; signed: SignedImages }) {
  const t = useTranslations();
  const qty = m.quantity !== null ? `${m.quantity}${m.unit ? ` ${m.unit}` : ''}` : null;
  return (
    <div className="flex gap-3 px-4 py-3">
      {m.imageFileId ? (
        <FileImage
          fileId={m.imageFileId}
          size="thumb"
          signedSrc={signed[m.imageFileId]}
          alt=""
          className="bg-muted size-16 shrink-0 rounded-md border object-cover"
        />
      ) : (
        <div aria-hidden className="bg-muted size-16 shrink-0 rounded-md border" />
      )}
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="font-medium wrap-anywhere">
          {m.name}
          {m.category ? (
            <span className="text-muted-foreground text-meta ms-2">{m.category}</span>
          ) : null}
        </p>
        <p className="text-meta text-muted-foreground">
          {t(`materials.space.${m.space}`)}
          {m.spec ? ` · ${m.spec}` : ''}
          {qty ? ` · ${qty}` : ''}
        </p>
        {m.locationNote ? (
          <p className="text-sm wrap-anywhere">
            <span className="text-muted-foreground">{t('field.material.location')} </span>
            {m.locationNote}
          </p>
        ) : null}
      </div>
    </div>
  );
}
