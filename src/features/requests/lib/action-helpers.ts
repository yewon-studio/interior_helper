import 'server-only';
import { z } from 'zod';
import { fail, mapDbError, type ActionResult } from '@/shared/contracts/errors';
import { logger, newRef, type LogFields } from '@/shared/lib/logger';

export function validationFail(error: z.ZodError): ActionResult<never> {
  const fieldErrors = z.flattenError(error).fieldErrors as Record<string, string[]>;
  return fail('VALIDATION_FAILED', { fieldErrors });
}

export function dbFail(
  event: string,
  error: { code?: string; message?: string },
  fields: LogFields,
): ActionResult<never> {
  const ref = newRef();
  logger.warn(event, { ...fields, ref, dbCode: error.code });
  return fail(mapDbError(error), { ref });
}

export function explainZeroRow(
  current: { archived_at: string | null } | null | undefined,
): ActionResult<never> {
  if (!current) return fail('NOT_FOUND');
  if (current.archived_at) return fail('CONFLICT');
  return fail('VERSION_CONFLICT');
}

export const isUniqueViolation = (e: { code?: string } | null | undefined) => e?.code === '23505';

export const nowIso = () => new Date().toISOString();
