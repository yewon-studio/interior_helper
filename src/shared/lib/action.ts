import 'server-only';
import type { ZodError, ZodType } from 'zod';
import { fail, mapDbError, type ActionResult, type ErrorCode } from '@/shared/contracts/errors';
import { logger, newRef, type LogFields } from '@/shared/lib/logger';

export function toFieldErrors(error: ZodError): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const path = issue.path.length ? issue.path.join('.') : '_form';
    const key = issue.message.startsWith('field.') ? issue.message : 'field.invalid';
    (out[path] ??= []).push(key);
  }
  return out;
}

export type Parsed<T> = { ok: true; data: T } | { ok: false; result: ActionResult<never> };

export function parseInput<T>(schema: ZodType<T>, raw: unknown): Parsed<T> {
  const parsed = schema.safeParse(raw);
  if (parsed.success) return { ok: true, data: parsed.data };
  return {
    ok: false,
    result: fail('VALIDATION_FAILED', { fieldErrors: toFieldErrors(parsed.error) }),
  };
}

export function dbFail(
  msg: string,
  error: { code?: string; message?: string },
  fields: LogFields = {},
): ActionResult<never> {
  const ref = newRef();
  const code: ErrorCode = mapDbError(error);
  logger.warn(msg, { ...fields, ref, dbCode: error.code, code });
  return fail(code, { ref });
}

export function formToObject(form: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  form.forEach((value, key) => {
    if (typeof value === 'string') out[key] = value;
  });
  return out;
}
