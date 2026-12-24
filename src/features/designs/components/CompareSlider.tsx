'use client';
import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useTranslations } from 'next-intl';
import { routes } from '@/shared/contracts/routes';
import {
  clipForPosition,
  compareDisabledReason,
  DEFAULT_POSITION,
  positionForKey,
  positionFromPointer,
} from '@/features/designs/lib/compare';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { NativeSelect } from '@/shared/ui/native-fields';

export interface CompareImage {
  id: string;
  fileId?: string;
  src?: string;
  label: string;
  designTitle: string;
  versionNo: number | null;
  pdfPage: number | null;
}

type LoadState = 'loading' | 'ok' | 'failed' | 'denied';

export const compareSrc = (img: CompareImage) =>
  img.src ?? routes.file(img.fileId ?? '', { size: 'view' });

const resetFailed = (prev: Record<string, LoadState>, ids: (string | null | undefined)[]) => {
  const next = { ...prev };
  let changed = false;
  for (const id of ids) {
    if (id && next[id] === 'failed') {
      next[id] = 'loading';
      changed = true;
    }
  }
  return changed ? next : prev;
};

export function CompareSlider({
  images,
  initialA,
  initialB,
  fixedPair = false,
  sideLabels,
  uiKey = 'design-compare',
  fit = 'contain',
  fitToggle = false,
}: {
  images: CompareImage[];
  initialA?: string;
  initialB?: string;
  fixedPair?: boolean;
  sideLabels?: { a: string; b: string };
  uiKey?: string;
  fit?: 'contain' | 'cover';
  fitToggle?: boolean;
}) {
  const t = useTranslations('designs');
  const [a, setA] = useState<string | null>(initialA ?? images[0]?.id ?? null);
  const [b, setB] = useState<string | null>(
    initialB ?? images.find((i) => i.id !== (initialA ?? images[0]?.id))?.id ?? null,
  );
  const [fitMode, setFitMode] = useState<'contain' | 'cover'>(fit);
  const [ratios, setRatios] = useState<Record<string, number>>({});
  const [pos, setPos] = useState(DEFAULT_POSITION);
  const [load, setLoad] = useState<Record<string, LoadState>>({});
  const [attempt, setAttempt] = useState<Record<string, number>>({});
  const frame = useRef<HTMLDivElement>(null);
  const raf = useRef<number | null>(null);
  const dragging = useRef(false);
  const hintId = useId();

  const imgA = images.find((i) => i.id === a) ?? null;
  const imgB = images.find((i) => i.id === b) ?? null;
  const frameRatio = fitToggle && imgA ? ratios[imgA.id] : undefined;
  const noteRatio = (id: string, el: HTMLImageElement) => {
    if (!fitToggle || !el.naturalWidth || !el.naturalHeight) return;
    const r = el.naturalWidth / el.naturalHeight;
    setRatios((prev) => (prev[id] === r ? prev : { ...prev, [id]: r }));
  };

  useEffect(() => {
    const targets = [imgA, imgB].filter((x): x is CompareImage => !!x);
    let cancelled = false;
    for (const img of targets) {
      if (load[img.id] === 'ok') continue;
      if (img.src) continue;
      fetch(routes.file(img.fileId ?? ''), { redirect: 'manual', credentials: 'same-origin' })
        .then((res) => {
          if (cancelled) return;
          if (res.type === 'opaqueredirect' || res.ok) {
            setLoad((prev) => resetFailed(prev, [img.id]));
            return;
          }
          setLoad((prev) => ({
            ...prev,
            [img.id]: res.status === 404 || res.status === 403 ? 'denied' : 'failed',
          }));
        })
        .catch(() => {
          if (!cancelled) setLoad((prev) => ({ ...prev, [img.id]: 'failed' }));
        });
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imgA?.id, imgB?.id, attempt[imgA?.id ?? ''], attempt[imgB?.id ?? '']]);

  const stateOf = (img: CompareImage | null) => (img ? (load[img.id] ?? 'loading') : 'loading');
  const failedA = stateOf(imgA) === 'failed';
  const failedB = stateOf(imgB) === 'failed';
  const reason = compareDisabledReason({
    candidateCount: images.length,
    a,
    b,
    denied: stateOf(imgA) === 'denied' || stateOf(imgB) === 'denied',
    loadFailed: failedA || failedB,
  });
  const disabled = reason !== null;
  const showImages = reason === null || reason === 'loadFailed';

  const selectA = (id: string | null) => {
    setA(id);
    setLoad((prev) => resetFailed(prev, [id]));
  };
  const selectB = (id: string | null) => {
    setB(id);
    setLoad((prev) => resetFailed(prev, [id]));
  };
  const retry = () => {
    const ids = [failedA ? imgA?.id : null, failedB ? imgB?.id : null].filter(
      (x): x is string => !!x,
    );
    setAttempt((prev) => {
      const next = { ...prev };
      for (const id of ids) next[id] = (next[id] ?? 0) + 1;
      return next;
    });
    setLoad((prev) => resetFailed(prev, ids));
  };

  const setFromPointer = (clientX: number) => {
    const rect = frame.current?.getBoundingClientRect();
    if (!rect) return;
    if (raf.current !== null) cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() =>
      setPos(positionFromPointer(clientX, rect.left, rect.width)),
    );
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    dragging.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    setFromPointer(e.clientX);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (dragging.current) setFromPointer(e.clientX);
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    dragging.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId))
      e.currentTarget.releasePointerCapture(e.pointerId);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const next = positionForKey(pos, e.key, e.shiftKey);
    if (next === null) return;
    e.preventDefault();
    setPos(next);
  };

  const optionLabel = (img: CompareImage) =>
    [
      img.label,
      img.designTitle,
      img.versionNo ? t('field.version', { no: img.versionNo }) : t('field.wholeDesign'),
      img.pdfPage ? t('field.pdfPage', { page: img.pdfPage }) : null,
    ]
      .filter(Boolean)
      .join(' · ');

  const onImgLoad = (id: string) =>
    setLoad((prev) => (prev[id] === 'denied' ? prev : { ...prev, [id]: 'ok' }));
  const onImgError = (id: string) =>
    setLoad((prev) => (prev[id] === 'denied' ? prev : { ...prev, [id]: 'failed' }));

  const aPct = Math.round(pos);
  const valueText = sideLabels
    ? `${sideLabels.a} ${aPct}% / ${sideLabels.b} ${100 - aPct}%`
    : t('compare.valueText', { a: aPct, b: 100 - aPct });

  return (
    <section aria-label={t('action.compare')} className="flex flex-col gap-3" data-ui-key={uiKey}>
      <div className={fixedPair ? 'hidden' : 'grid gap-2 sm:grid-cols-2'}>
        <label className="flex min-w-0 flex-col gap-1.5 text-sm">
          <span className="font-medium">{t('compare.sideA')}</span>
          <NativeSelect
            value={a ?? ''}
            onChange={(e) => selectA(e.target.value || null)}
            disabled={images.length < 2}
            data-ui-key={`${uiKey}-select-a`}
          >
            <option value="">{t('compare.choose')}</option>
            {images.map((img) => (
              <option key={img.id} value={img.id} disabled={img.id === b}>
                {optionLabel(img)}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label className="flex min-w-0 flex-col gap-1.5 text-sm">
          <span className="font-medium">{t('compare.sideB')}</span>
          <NativeSelect
            value={b ?? ''}
            onChange={(e) => selectB(e.target.value || null)}
            disabled={images.length < 2}
            data-ui-key={`${uiKey}-select-b`}
          >
            <option value="">{t('compare.choose')}</option>
            {images.map((img) => (
              <option key={img.id} value={img.id} disabled={img.id === a}>
                {optionLabel(img)}
              </option>
            ))}
          </NativeSelect>
        </label>
      </div>

      <div
        ref={frame}
        className="bg-muted relative max-h-[70svh] w-full min-w-0 touch-none overflow-hidden rounded-md border select-none"
        style={{ aspectRatio: frameRatio ? String(frameRatio) : '16 / 10' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        data-testid="compare-frame"
      >
        {imgB && showImages && !failedB ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={`${imgB.id}:${attempt[imgB.id] ?? 0}`}
            src={compareSrc(imgB)}
            alt={imgB.label}
            draggable={false}
            onLoad={() => onImgLoad(imgB.id)}
            onError={() => onImgError(imgB.id)}
            className={`absolute inset-0 h-full w-full ${fitMode === 'cover' ? 'object-cover' : 'object-contain'}`}
            data-testid="compare-b"
          />
        ) : null}
        {imgA && showImages && !failedA ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={`${imgA.id}:${attempt[imgA.id] ?? 0}`}
            src={compareSrc(imgA)}
            alt={imgA.label}
            draggable={false}
            onLoad={(e) => {
              onImgLoad(imgA.id);
              noteRatio(imgA.id, e.currentTarget);
            }}
            onError={() => onImgError(imgA.id)}
            style={{ clipPath: clipForPosition(pos) }}
            className={`bg-muted absolute inset-0 h-full w-full ${fitMode === 'cover' ? 'object-cover' : 'object-contain'}`}
            data-testid="compare-a"
          />
        ) : null}
        {disabled ? (
          <div
            role="status"
            className="text-muted-foreground absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center text-sm"
          >
            <span
              className={reason === 'loadFailed' ? 'bg-background/90 rounded-sm px-2 py-1' : ''}
            >
              {t(`compare.disabled.${reason}`)}
            </span>
            {reason === 'loadFailed' ? (
              <Button variant="outline" onClick={retry} data-ui-key={`${uiKey}-retry`}>
                <RefreshCw aria-hidden />
                {t('compare.retry')}
              </Button>
            ) : null}
          </div>
        ) : (
          <>
            <span className="bg-background/80 absolute top-2 left-2 rounded-sm px-1.5 text-xs">
              {sideLabels?.a ?? t('compare.sideA')}
            </span>
            <span className="bg-background/80 absolute top-2 right-2 rounded-sm px-1.5 text-xs">
              {sideLabels?.b ?? t('compare.sideB')}
            </span>
            <div
              role="slider"
              tabIndex={0}
              aria-label={t('compare.handle')}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={aPct}
              aria-valuetext={valueText}
              aria-describedby={hintId}
              onKeyDown={onKeyDown}
              data-ui-key={`${uiKey}-handle`}
              style={{ left: `${pos}%` }}
              className="focus-visible:ring-ring/50 absolute top-0 bottom-0 w-6 -translate-x-1/2 cursor-ew-resize rounded-sm outline-none focus-visible:ring-3"
            >
              <span className="bg-background absolute top-0 bottom-0 left-1/2 w-0.5 -translate-x-1/2 shadow-sm" />
              <span className="border-border bg-background absolute top-1/2 left-1/2 h-6 w-6 -translate-1/2 rounded-full border" />
            </div>
          </>
        )}
      </div>
      {fitToggle ? (
        <div
          role="group"
          aria-label={t('compare.fitLabel')}
          className="flex w-max gap-1"
          data-ui-key={`${uiKey}-fit`}
        >
          {(['cover', 'contain'] as const).map((m) => (
            <Button
              key={m}
              type="button"
              size="sm"
              variant={fitMode === m ? 'secondary' : 'ghost'}
              aria-pressed={fitMode === m}
              onClick={() => setFitMode(m)}
              data-ui-key={`${uiKey}-fit-${m}`}
            >
              {t(m === 'cover' ? 'compare.fitCover' : 'compare.fitContain')}
            </Button>
          ))}
        </div>
      ) : null}
      <p className="text-meta text-muted-foreground flex flex-wrap justify-between gap-x-3">
        <span id={hintId}>{t('compare.keyboardHint')}</span>
        {!disabled ? (
          <span aria-hidden className="whitespace-nowrap">
            {valueText}
          </span>
        ) : null}
      </p>
    </section>
  );
}
