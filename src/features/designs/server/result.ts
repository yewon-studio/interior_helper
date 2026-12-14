import 'server-only';
import { z } from 'zod';
import { fail, mapDbError, type ActionResult } from '@/shared/contracts/errors';
import { logger, newRef, type LogFields } from '@/shared/lib/logger';

export function dbFail(
  msg: string,
  error: { code?: string; message?: string },
  fields: LogFields = {},
): ActionResult<never> {
  const ref = newRef();
  logger.warn(msg, { ...fields, ref, dbCode: error.code });
  return fail(mapDbError(error), { ref });
}

export function invalid(error: z.ZodError): ActionResult<never> {
  return fail('VALIDATION_FAILED', {
    fieldErrors: z.flattenError(error).fieldErrors as Record<string, string[]>,
  });
}

export interface LockedRowState {
  version: number;
  archived_at: string | null;
}
type Lookup = {
  data: LockedRowState | null;
  error: { code?: string; message?: string } | null;
};

export async function explainNoRow(
  lookup: PromiseLike<Lookup>,
  baseVersion: number,
  opts: { rejectArchived: boolean; msg: string; fields?: LogFields },
): Promise<ActionResult<never>> {
  const { data, error } = await lookup;
  if (error) return dbFail(opts.msg, error, opts.fields);
  if (!data) return fail('NOT_FOUND');
  if (opts.rejectArchived && data.archived_at) return fail('CONFLICT');
  if (data.version !== baseVersion) return fail('VERSION_CONFLICT');
  return fail('NOT_FOUND');
}
