import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import type { ProjectAccess } from '@/shared/contracts/integration';
import { routes } from '@/shared/contracts/routes';
import {
  ArchivedBadge,
  ConfirmStateBadge,
  VisibilityBadge,
} from '@/features/designs/components/StateBadges';
import { FileImage } from '@/features/files/components/FileImage';
import { signImages } from '@/features/files/server/signed-images';
import type { MaterialListItem } from '@/features/materials/types';

export async function MaterialList({
  items,
  viewer,
}: {
  items: MaterialListItem[];
  viewer: ProjectAccess;
}) {
  const t = await getTranslations('materials');
  const tc = await getTranslations('common');
  const editor = viewer.as === 'editor';
  const signed = await signImages(
    items.map((m) => m.imageFileId),
    'thumb',
  );
  return (
    <ul className="flex flex-col gap-2">
      {items.map((m) => {
        const href = editor
          ? routes.app.material(viewer.companySlug, viewer.projectId, m.id)
          : routes.portal.material(viewer.projectId, m.id);
        return (
          <li
            key={m.id}
            data-key={m.id}
            className="bg-card hover:border-ring/50 min-w-0 rounded-lg border shadow-xs transition-colors"
          >
            <Link
              href={href}
              data-ui-key="material-list-item"
              className="focus-visible:ring-ring/50 flex gap-3 rounded-lg p-3 outline-none focus-visible:ring-3"
            >
              <div className="bg-muted h-16 w-16 shrink-0 overflow-hidden rounded-sm">
                {m.imageFileId ? (
                  <FileImage
                    fileId={m.imageFileId}
                    size="thumb"
                    signedSrc={signed[m.imageFileId]}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : null}
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
                <div className="flex flex-wrap items-center gap-1">
                  <span className="min-w-0 font-medium break-words">{m.name}</span>
                  {editor ? (
                    <VisibilityBadge
                      isPublic={m.isPublic}
                      label={m.isPublic ? tc('visibility.public') : tc('visibility.private')}
                    />
                  ) : null}
                  {editor || m.confirmState !== 'none' ? (
                    <ConfirmStateBadge
                      state={m.confirmState}
                      label={t(`confirmState.${m.confirmState}`)}
                    />
                  ) : null}
                  {m.archivedAt ? <ArchivedBadge label={tc('filter.archived')} /> : null}
                </div>
                <p className="text-meta text-muted-foreground">
                  {[m.category, t(`space.${m.space}`)].filter(Boolean).join(' · ')}
                </p>
                {m.spec ? <p className="text-muted-foreground line-clamp-2">{m.spec}</p> : null}
                <p className="text-meta" data-numeric>
                  {m.quantity !== null
                    ? `${t('field.quantity')} ${m.quantity}${m.unit ? ` ${m.unit}` : ''}`
                    : null}
                </p>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
