import type { ErrorCode } from '@/shared/contracts/errors';

export interface AdminDbError {
  code: ErrorCode;
  reasonKey?: string;
}

const REASONS: Record<string, AdminDbError> = {
  not_member: { code: 'CONFLICT', reasonKey: 'error.notMember' },
  already_owner: { code: 'CONFLICT', reasonKey: 'error.alreadyOwner' },
  self_target: { code: 'CONFLICT', reasonKey: 'error.selfTarget' },
  sole_owner: { code: 'CONFLICT', reasonKey: 'error.soleOwner' },
  not_found: { code: 'NOT_FOUND' },
};

export function explainAdminDbError(message: string | undefined): AdminDbError | null {
  if (!message) return null;
  const key = Object.keys(REASONS).find((k) => message === k || message.endsWith(`: ${k}`));
  return key ? (REASONS[key] ?? null) : null;
}
