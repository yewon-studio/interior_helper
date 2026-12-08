'use client';
// 메인 사진 보드 (수정1차) — 메인 화면에 프로젝트와 무관하게 사진을 올린다.
//  구역 3개: 위 슬라이드 · 아래 사례 · 미분류(올려만 둠). 메인에 보이는 사진(슬라이드+사례) 합계 20장.
//  작게 모아 보는 격자(한 줄 10칸) — 사진을 누르거나 마우스를 올리면 동작 버튼이 나온다.
import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { ArrowLeft, ArrowRight, Copy, ImagePlus, Trash2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useActionErrorText } from '@/shared/ui/action-error';
import { FileDropArea } from '@/shared/ui/file-drop-area';
import { cn } from '@/shared/lib/utils';
import {
  MAIN_ALL_MAX,
  MAIN_VISIBLE_MAX,
  PHOTO_ACCEPT,
  shrinkPhoto,
  type MainZone,
} from '@/features/portfolio/lib/photo-prep';
import { publicImageUrl } from '@/features/portfolio/routes';
import {
  archiveMainPhoto,
  moveMainPhoto,
  updateMainPhoto,
  uploadMainPhoto,
} from '@/features/portfolio/server/photo-actions';
import type { ManageMainPhoto } from '@/features/portfolio/server/manage-queries';

const ZONES: MainZone[] = ['slide', 'case', 'unsorted'];
const ZONE_KEY = { slide: 'zoneSlide', case: 'zoneCase', unsorted: 'zoneUnsorted' } as const;
const HINT_KEY = {
  slide: 'zoneSlideHint',
  case: 'zoneCaseHint',
  unsorted: 'zoneUnsortedHint',
} as const;

export function MainPhotoBoard({
  companyId,
  photos,
}: {
  companyId: string;
  photos: ManageMainPhoto[];
}) {
  const t = useTranslations('portfolio.manage.main');
  const router = useRouter();
  const errText = useActionErrorText();
  const [pending, start] = useTransition();
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const inputs = useRef<Partial<Record<MainZone, HTMLInputElement | null>>>({});

  const visible = photos.filter((p) => p.zone !== 'unsorted').length;
  const busy = pending || progress !== null;

  const run = (
    p: Promise<{ ok: boolean; error?: Parameters<typeof errText>[0] }>,
    okMsg?: string,
  ) =>
    start(async () => {
      const res = await p;
      if (res.ok) {
        if (okMsg) toast.success(okMsg);
        router.refresh();
      } else if (res.error) toast.error(errText(res.error));
    });

  const upload = async (zone: MainZone, list: FileList | null) => {
    if (!list || !list.length) return;
    const files = [...list];
    let failed = 0;
    let done = 0;
    setProgress({ done, total: files.length });
    for (const f of files) {
      const fd = new FormData();
      fd.set('companyId', companyId);
      fd.set('zone', zone);
      fd.set('file', await shrinkPhoto(f), f.name);
      const res = await uploadMainPhoto(fd);
      if (!res.ok) {
        failed += 1;
        // 한도에 닿으면 남은 사진은 시도하지 않는다
        if (res.error.code === 'CONFLICT') {
          failed += files.length - done - 1;
          toast.error(errText(res.error));
          break;
        }
      }
      done += 1;
      setProgress({ done, total: files.length });
    }
    setProgress(null);
    const input = inputs.current[zone];
    if (input) input.value = '';
    if (failed) toast.warning(t('failed', { n: failed }));
    else toast.success(t('uploaded'));
    router.refresh();
  };

  const move = (p: ManageMainPhoto, zone: MainZone) =>
    run(updateMainPhoto({ companyId, photoId: p.id, baseVersion: p.version, zone }));

  return (
    <div className="flex flex-col gap-5" data-ui-key="portfolio-main-board">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-muted-foreground text-sm">{t('hint')}</p>
        <div className="flex flex-wrap gap-1.5 text-sm" data-numeric>
          <span
            className={cn(
              'rounded-full border px-3 py-1',
              visible >= MAIN_VISIBLE_MAX && 'border-primary font-semibold',
            )}
          >
            {t('counter', { n: visible, max: MAIN_VISIBLE_MAX })}
          </span>
          <span className="text-muted-foreground rounded-full border px-3 py-1">
            {t('counterAll', { n: photos.length, max: MAIN_ALL_MAX })}
          </span>
        </div>
      </div>
      {progress ? (
        <p className="bg-muted rounded-md px-3 py-2 text-sm" role="status">
          {t('uploading', { done: progress.done, total: progress.total })}
        </p>
      ) : null}

      {ZONES.map((zone) => {
        const list = photos.filter((p) => p.zone === zone);
        const key = `zone-${zone}`;
        return (
          <FileDropArea
            as="section"
            key={zone}
            aria-labelledby={key}
            className={cn('rounded-lg border p-4', zone === 'unsorted' && 'border-dashed')}
            data-ui-key={`portfolio-main-${zone}`}
            disabled={busy}
            hint={t('dropHere', { zone: t(ZONE_KEY[zone]) })}
            onFiles={(files) => void upload(zone, files)}
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 id={key} className="text-sm font-semibold">
                  {t(ZONE_KEY[zone])}{' '}
                  <span className="text-muted-foreground font-normal" data-numeric>
                    {list.length}
                  </span>
                </h3>
                <p className="text-muted-foreground text-meta">{t(HINT_KEY[zone])}</p>
              </div>
              <input
                ref={(el) => {
                  inputs.current[zone] = el;
                }}
                type="file"
                accept={PHOTO_ACCEPT}
                multiple
                className="sr-only"
                onChange={(e) => void upload(zone, e.target.files)}
                data-ui-key={`portfolio-main-upload-${zone}`}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => inputs.current[zone]?.click()}
              >
                <ImagePlus aria-hidden />
                {t('uploadTo', { zone: t(ZONE_KEY[zone]) })}
              </Button>
            </div>
            {list.length === 0 ? (
              <p className="text-muted-foreground text-meta">
                {zone === 'slide'
                  ? t('slideEmptyNote')
                  : zone === 'case'
                    ? t('caseEmptyNote')
                    : t('empty')}
              </p>
            ) : (
              <ul className="grid grid-cols-5 gap-1.5 sm:grid-cols-8 lg:grid-cols-10">
                {list.map((p, i) => {
                  const on = activeId === p.id;
                  return (
                    <li key={p.id} className="group relative">
                      <button
                        type="button"
                        onClick={() => setActiveId(on ? null : p.id)}
                        aria-expanded={on}
                        aria-label={`${t(ZONE_KEY[zone])} ${i + 1}`}
                        className="focus-visible:ring-ring/50 block w-full overflow-hidden rounded outline-none focus-visible:ring-3"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element -- 공개 버킷 사본(썸네일) */}
                        <img
                          src={publicImageUrl(p.thumbPath)}
                          alt=""
                          loading="lazy"
                          className="bg-muted aspect-square w-full object-cover"
                        />
                      </button>
                      <span
                        className="absolute top-0.5 left-0.5 grid h-4 min-w-4 place-items-center rounded bg-black/60 px-1 text-[10px] text-white"
                        data-numeric
                        aria-hidden
                      >
                        {i + 1}
                      </span>
                      {p.alsoCase ? (
                        <span
                          className="absolute top-0.5 right-0.5 grid h-4 place-items-center rounded bg-white/90 px-1 text-[10px]"
                          title={t('alsoCase')}
                        >
                          <Copy aria-hidden className="size-2.5" />
                        </span>
                      ) : null}
                      <div
                        className={cn(
                          'absolute inset-0 grid grid-cols-2 content-end gap-0.5 rounded bg-black/65 p-0.5 text-white',
                          on ? 'opacity-100' : 'pointer-events-none opacity-0',
                          'group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100',
                        )}
                      >
                        {ZONES.filter((z) => z !== zone).map((z) => (
                          <button
                            key={z}
                            type="button"
                            disabled={busy}
                            onClick={() => move(p, z)}
                            className="h-5 rounded bg-white/20 px-0.5 text-[10px] leading-none hover:bg-white/35 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
                            data-ui-key={`portfolio-main-to-${z}`}
                          >
                            {t(
                              z === 'slide'
                                ? 'moveToSlide'
                                : z === 'case'
                                  ? 'moveToCase'
                                  : 'moveToUnsorted',
                            )}
                          </button>
                        ))}
                        {zone === 'slide' ? (
                          <button
                            type="button"
                            disabled={busy}
                            aria-pressed={p.alsoCase}
                            onClick={() =>
                              run(
                                updateMainPhoto({
                                  companyId,
                                  photoId: p.id,
                                  baseVersion: p.version,
                                  alsoCase: !p.alsoCase,
                                }),
                              )
                            }
                            className={cn(
                              'col-span-2 h-5 rounded px-0.5 text-[10px] leading-none focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none',
                              p.alsoCase ? 'bg-white text-black' : 'bg-white/20 hover:bg-white/35',
                            )}
                            data-ui-key="portfolio-main-also-case"
                          >
                            {t('alsoCase')}
                          </button>
                        ) : null}
                        <div className="col-span-2 flex items-center justify-between gap-0.5">
                          <button
                            type="button"
                            aria-label={t('earlier')}
                            disabled={busy || i === 0}
                            onClick={() =>
                              run(moveMainPhoto({ companyId, photoId: p.id, direction: 'earlier' }))
                            }
                            className="grid h-5 w-5 place-items-center rounded bg-white/20 hover:bg-white/35 disabled:opacity-30"
                          >
                            <ArrowLeft aria-hidden className="size-3" />
                          </button>
                          <button
                            type="button"
                            aria-label={t('later')}
                            disabled={busy || i === list.length - 1}
                            onClick={() =>
                              run(moveMainPhoto({ companyId, photoId: p.id, direction: 'later' }))
                            }
                            className="grid h-5 w-5 place-items-center rounded bg-white/20 hover:bg-white/35 disabled:opacity-30"
                          >
                            <ArrowRight aria-hidden className="size-3" />
                          </button>
                          <button
                            type="button"
                            aria-label={t('remove')}
                            disabled={busy}
                            onClick={() => {
                              if (window.confirm(t('removeConfirm')))
                                run(
                                  archiveMainPhoto({
                                    companyId,
                                    photoId: p.id,
                                    baseVersion: p.version,
                                  }),
                                  t('removed'),
                                );
                            }}
                            className="grid h-5 w-5 place-items-center rounded bg-red-500/80 hover:bg-red-500"
                            data-ui-key="portfolio-main-remove"
                          >
                            <Trash2 aria-hidden className="size-3" />
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </FileDropArea>
        );
      })}
    </div>
  );
}
