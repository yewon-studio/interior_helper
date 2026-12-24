import { createUploadIntent } from '@/features/files/server/actions';
import { finalizeUpload } from '@/features/files/lib/finalize';
import {
  checkNameAndSize,
  extOf,
  formatMatches,
  SNIFF_BYTES,
  sniffFormat,
  type UploadKind,
} from '@/features/files/lib/rules';
import type { ErrorCode } from '@/shared/contracts/errors';
import { FILE_RULES } from '@/shared/contracts/domain';
import type { FinalizedFile } from '@/shared/contracts/integration';
import { createBrowserSupabase } from '@/shared/lib/supabase/browser';

export interface UploadTarget {
  kind: UploadKind;
  projectId: string | null;
  companyId: string;
}

export type PrecheckIssue = 'type' | 'size' | 'heic' | 'renamed';

export type UploadPhase = 'checking' | 'uploading' | 'processing';

export type UploadOutcome =
  | { ok: true; file: FinalizedFile & { status: 'ready' } }
  | { ok: false; precheck: PrecheckIssue }
  | { ok: false; rejectReason: NonNullable<FinalizedFile['rejectReason']> }
  | { ok: false; code: ErrorCode; ref?: string }
  | { ok: false; interrupted: true };

export async function precheckFile(kind: UploadKind, file: File): Promise<PrecheckIssue | null> {
  const ext = extOf(file.name);
  if ((ext === '.heic' || ext === '.heif') && !FILE_RULES[kind].exts.includes(ext)) return 'heic';
  const basic = checkNameAndSize(kind, file.name, file.size);
  if (basic) return basic;
  const head = new Uint8Array(await file.slice(0, SNIFF_BYTES).arrayBuffer());
  return formatMatches(kind, file.name, sniffFormat(head)) ? null : 'renamed';
}

export async function uploadFile(
  file: File,
  target: UploadTarget,
  onPhase?: (phase: UploadPhase) => void,
): Promise<UploadOutcome> {
  onPhase?.('checking');
  const issue = await precheckFile(target.kind, file);
  if (issue) return { ok: false, precheck: issue };

  const intent = await createUploadIntent({
    kind: target.kind,
    projectId: target.projectId,
    companyId: target.companyId,
    fileName: file.name,
    sizeBytes: file.size,
    mime: file.type,
  });
  if (!intent.ok) return { ok: false, code: intent.error.code, ref: intent.error.ref };

  onPhase?.('uploading');
  const { error } = await createBrowserSupabase()
    .storage.from(intent.data.bucket)
    .uploadToSignedUrl(intent.data.path, intent.data.token, file, {
      contentType: file.type || 'application/octet-stream',
    });
  if (error) return { ok: false, interrupted: true };

  onPhase?.('processing');
  const fin = await finalizeUpload(intent.data.fileId).catch(() => null);
  if (!fin) return { ok: false, interrupted: true };
  if (!fin.ok) return { ok: false, code: fin.error.code, ref: fin.error.ref };
  if (fin.data.status === 'rejected') {
    return { ok: false, rejectReason: fin.data.rejectReason ?? 'type' };
  }
  return { ok: true, file: { ...fin.data, status: 'ready' } };
}
