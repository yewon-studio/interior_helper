import type { PhotoPhase } from '@/shared/contracts/domain';
import type { ActionResult } from '@/shared/contracts/errors';
import type { FilesApi } from '@/shared/contracts/integration';
import { withRetry, type RetryOptions } from './retry';
import type { QueueAction, UploadItem } from './upload-queue';

export interface CommonInput {
  projectId: string;
  companyId: string;
  phase: PhotoPhase;
  capturedOn: string | null;
  description: string;
  isPublic: boolean;
}

export interface PipelineDeps {
  createUploadIntent: FilesApi['createUploadIntent'];
  finalizeUpload: FilesApi['finalizeUpload'];
  upload(
    bucket: string,
    path: string,
    token: string,
    file: File,
    onProgress: (fraction: number) => void,
  ): Promise<{ ok: true } | { ok: false; alreadyExists: boolean }>;
  createPhoto(input: {
    id: string;
    projectId: string;
    fileId: string;
    thumbFileId: string | null;
    phase: PhotoPhase;
    capturedOn: string | null;
    description: string;
    isPublic: boolean;
  }): Promise<ActionResult<{ id: string }>>;
}

export async function runUploadItem(
  item: UploadItem,
  file: File,
  common: CommonInput,
  deps: PipelineDeps,
  dispatch: (a: QueueAction) => void,
): Promise<void> {
  const key = item.key;
  try {
    let { fileId, intent } = item;

    if (!fileId || !intent) {
      dispatch({ type: 'stage', key, stage: 'uploading' });
      const res = await deps.createUploadIntent({
        kind: 'photo_original',
        projectId: common.projectId,
        companyId: common.companyId,
        fileName: item.name,
        sizeBytes: item.size,
        mime: item.mime,
      });
      if (!res.ok) {
        dispatch({
          type: 'fail',
          key,
          error: { kind: 'code', code: res.error.code, ref: res.error.ref },
        });
        return;
      }
      fileId = res.data.fileId;
      intent = { bucket: res.data.bucket, path: res.data.path, token: res.data.token };
      dispatch({ type: 'patch', key, patch: { fileId, intent } });
    }

    dispatch({ type: 'stage', key, stage: 'uploading' });
    const up = await deps.upload(intent.bucket, intent.path, intent.token, file, (progress) =>
      dispatch({ type: 'progress', key, progress }),
    );
    if (!up.ok && !up.alreadyExists) {
      dispatch({ type: 'fail', key, error: { kind: 'network' } });
      return;
    }

    dispatch({ type: 'stage', key, stage: 'finalizing' });
    const fin = await deps.finalizeUpload(fileId);
    if (!fin.ok) {
      dispatch({
        type: 'fail',
        key,
        error: { kind: 'code', code: fin.error.code, ref: fin.error.ref },
      });
      return;
    }
    if (fin.data.status === 'rejected') {
      dispatch({
        type: 'fail',
        key,
        error: { kind: 'reject', reason: fin.data.rejectReason ?? 'corrupt' },
        needsNewFile: true,
      });
      return;
    }
    const thumbFileId = fin.data.thumbFileId ?? null;
    dispatch({
      type: 'patch',
      key,
      patch: { thumbFileId, serverCapturedOn: fin.data.capturedOn ?? null },
    });

    dispatch({ type: 'stage', key, stage: 'saving' });
    const saved = await deps.createPhoto({
      id: item.photoId,
      projectId: common.projectId,
      fileId,
      thumbFileId,
      phase: item.phase ?? common.phase,
      capturedOn: common.capturedOn ?? item.exifDate ?? fin.data.capturedOn ?? null,
      description: common.description,
      isPublic: common.isPublic,
    });
    if (!saved.ok) {
      dispatch({
        type: 'fail',
        key,
        error: { kind: 'code', code: saved.error.code, ref: saved.error.ref },
      });
      return;
    }
    dispatch({ type: 'stage', key, stage: 'done' });
  } catch {
    dispatch({ type: 'fail', key, error: { kind: 'network' } });
  }
}

export async function runUploadItemWithRetry(
  key: string,
  file: File,
  common: CommonInput,
  deps: PipelineDeps,
  dispatch: (a: QueueAction) => void,
  getItem: (key: string) => UploadItem | undefined,
  opts: Pick<RetryOptions<unknown>, 'delays' | 'sleep'> = {},
): Promise<void> {
  await withRetry(
    async () => {
      const item = getItem(key);
      if (item) await runUploadItem(item, file, common, deps, dispatch);
      return getItem(key);
    },
    {
      ...opts,
      shouldRetry: (item) => item?.stage === 'failed' && item.error?.kind === 'network',
      onRetry: (attempt) => dispatch({ type: 'autoRetry', key, attempt }),
    },
  );
}
