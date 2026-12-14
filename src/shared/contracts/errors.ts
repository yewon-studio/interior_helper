export const ERROR_CODES = [
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'VALIDATION_FAILED',
  'VERSION_CONFLICT',
  'STALE_REVISION',
  'ALREADY_CONFIRMED',
  'FILE_TYPE_REJECTED',
  'FILE_TOO_LARGE',
  'FILE_CORRUPT',
  'FILE_NOT_READY',
  'INVITE_INVALID',
  'INVITE_USED',
  'INVITE_EMAIL_MISMATCH',
  'SLUG_TAKEN',
  'RATE_LIMITED',
  'CONFLICT',
  'INTERNAL',
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export interface AppError {
  code: ErrorCode;
  fieldErrors?: Record<string, string[]>;
  ref?: string;
}

export type ActionResult<T = void> = { ok: true; data: T } | { ok: false; error: AppError };

export const ok = <T>(data: T): ActionResult<T> => ({ ok: true, data });
export const fail = (code: ErrorCode, extra?: Omit<AppError, 'code'>): ActionResult<never> => ({
  ok: false,
  error: { code, ...extra },
});

export const errorMessageKey = (code: ErrorCode) => `errors.${code}` as const;

const DB_MESSAGE_MAP: Record<string, ErrorCode> = {
  forbidden: 'FORBIDDEN',
  project_not_found: 'NOT_FOUND',
  stale_revision: 'STALE_REVISION',
  already_confirmed: 'ALREADY_CONFIRMED',
  not_confirmed: 'CONFLICT',
  reason_required: 'VALIDATION_FAILED',
  invalid_target: 'VALIDATION_FAILED',
  archived: 'CONFLICT',
  file_not_found: 'NOT_FOUND',
  file_not_ready: 'FILE_NOT_READY',
  file_already_attached: 'CONFLICT',
  file_scope_mismatch: 'FORBIDDEN',
  file_kind_mismatch: 'FILE_TYPE_REJECTED',
  file_not_owned: 'FORBIDDEN',
  scope_mismatch: 'FORBIDDEN',
  invite_not_found: 'INVITE_INVALID',
  invite_expired: 'INVITE_INVALID',
  invite_revoked: 'INVITE_INVALID',
  invite_used: 'INVITE_USED',
  invite_email_mismatch: 'INVITE_EMAIL_MISMATCH',
  slug_taken: 'SLUG_TAKEN',
  owner_role_locked: 'FORBIDDEN',
  pm_must_be_member: 'VALIDATION_FAILED',
  featured_limit: 'CONFLICT',
  business_locked: 'FORBIDDEN',
  not_found: 'NOT_FOUND',
};

export function mapDbError(e: { code?: string; message?: string } | null | undefined): ErrorCode {
  if (!e) return 'INTERNAL';
  const msg = (e.message ?? '').trim();
  if (e.code === 'P0001') {
    if (msg.startsWith('immutable_column:') || msg.startsWith('system_column:')) return 'FORBIDDEN';
    return DB_MESSAGE_MAP[msg] ?? 'INTERNAL';
  }
  switch (e.code) {
    case '42501':
      return 'FORBIDDEN';
    case '23505':
      return 'CONFLICT';
    case '23514':
      return 'VALIDATION_FAILED';
    case '23503':
      return 'VALIDATION_FAILED';
    case '22P02':
      return 'VALIDATION_FAILED';
    case 'PGRST116':
      return 'NOT_FOUND';
    default:
      return 'INTERNAL';
  }
}
