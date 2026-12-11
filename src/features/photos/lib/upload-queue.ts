import { FILE_RULES, type PhotoPhase } from '@/shared/contracts/domain';
import type { ErrorCode } from '@/shared/contracts/errors';
import { CONVERT_EXTS, extOf } from './image-prep';

export type UploadStage = 'queued' | 'uploading' | 'finalizing' | 'saving' | 'done' | 'failed';

export type UploadError =
  | { kind: 'code'; code: ErrorCode; ref?: string }
  | { kind: 'reject'; reason: 'type' | 'size' | 'corrupt' | 'pixels' }
  | { kind: 'network' };

export interface UploadItem {
  key: string;
  photoId: string;
  name: string;
  size: number;
  mime: string;
  stage: UploadStage;
  fileId: string | null;
  thumbFileId: string | null;
  intent: { bucket: string; path: string; token: string } | null;
  exifDate: string | null;
  serverCapturedOn: string | null;
  error: UploadError | null;
  needsNewFile: boolean;
  phase: PhotoPhase | null;
  progress: number;
  autoRetry: number;
}

export type QueueAction =
  | { type: 'add'; items: UploadItem[] }
  | { type: 'remove'; key: string }
  | { type: 'stage'; key: string; stage: UploadStage; patch?: Partial<UploadItem> }
  | { type: 'patch'; key: string; patch: Partial<UploadItem> }
  | { type: 'progress'; key: string; progress: number }
  | { type: 'autoRetry'; key: string; attempt: number }
  | { type: 'fail'; key: string; error: UploadError; needsNewFile?: boolean }
  | { type: 'retry'; key: string }
  | { type: 'clearDone' };

export function createUploadItem(
  file: { name: string; size: number; type: string },
  key: string,
  photoId: string,
): UploadItem {
  return {
    key,
    photoId,
    name: file.name,
    size: file.size,
    mime: file.type,
    stage: 'queued',
    fileId: null,
    thumbFileId: null,
    intent: null,
    exifDate: null,
    serverCapturedOn: null,
    error: null,
    needsNewFile: false,
    phase: null,
    progress: 0,
    autoRetry: 0,
  };
}

const RULE = FILE_RULES.photo_original;
export const RAW_MAX_BYTES = RULE.maxBytes * 3;
export const PICK_EXTS = [...RULE.exts, ...CONVERT_EXTS] as const;

export function validatePhotoFile(f: {
  name: string;
  size: number;
  type: string;
}): null | 'heic' | 'type' | 'size' {
  const ext = extOf(f.name);
  if (ext === '.heic' || ext === '.heif' || /image\/hei[cf]/i.test(f.type)) return 'heic';
  if (!(PICK_EXTS as readonly string[]).includes(ext)) return 'type';
  if (f.size <= 0 || f.size > RAW_MAX_BYTES) return 'size';
  return null;
}

export const fitsUploadLimit = (size: number) => size > 0 && size <= RULE.maxBytes;

export function uploadQueueReducer(state: UploadItem[], action: QueueAction): UploadItem[] {
  const update = (key: string, fn: (i: UploadItem) => UploadItem) =>
    state.map((i) => (i.key === key ? fn(i) : i));
  switch (action.type) {
    case 'add':
      return [...state, ...action.items];
    case 'remove':
      return state.filter((i) => i.key !== action.key || i.stage === 'done' || isActive(i));
    case 'stage':
      return update(action.key, (i) => ({
        ...i,
        ...action.patch,
        stage: action.stage,
        error: null,
      }));
    case 'patch':
      return update(action.key, (i) => ({ ...i, ...action.patch }));
    case 'progress':
      return update(action.key, (i) => ({ ...i, progress: action.progress }));
    case 'autoRetry':
      return update(action.key, (i) => ({ ...i, autoRetry: action.attempt }));
    case 'fail':
      return update(action.key, (i) => ({
        ...i,
        stage: 'failed',
        error: action.error,
        needsNewFile: action.needsNewFile ?? i.needsNewFile,
      }));
    case 'retry':
      return update(action.key, (i) =>
        i.stage !== 'failed'
          ? i
          : i.needsNewFile
            ? {
                ...i,
                stage: 'queued',
                error: null,
                fileId: null,
                intent: null,
                thumbFileId: null,
                needsNewFile: false,
                progress: 0,
                autoRetry: 0,
              }
            : { ...i, stage: 'queued', error: null, progress: 0, autoRetry: 0 },
      );
    case 'clearDone':
      return state.filter((i) => i.stage !== 'done');
  }
}

export const isActive = (i: UploadItem) =>
  i.stage === 'uploading' || i.stage === 'finalizing' || i.stage === 'saving';

export function summarizeQueue(items: UploadItem[]) {
  return {
    total: items.length,
    done: items.filter((i) => i.stage === 'done').length,
    failed: items.filter((i) => i.stage === 'failed').length,
    active: items.filter(isActive).length,
    queued: items.filter((i) => i.stage === 'queued').length,
  };
}

export const STAGE_PROGRESS: Record<UploadStage, number> = {
  queued: 0,
  uploading: 5,
  finalizing: 70,
  saving: 90,
  done: 100,
  failed: 0,
};

export function itemProgress(i: Pick<UploadItem, 'stage' | 'progress'>): number {
  if (i.stage !== 'uploading') return STAGE_PROGRESS[i.stage];
  const lo = STAGE_PROGRESS.uploading;
  return Math.round(lo + (STAGE_PROGRESS.finalizing - lo) * Math.min(1, Math.max(0, i.progress)));
}
