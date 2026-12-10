import { z } from 'zod';
import { REQUEST_STATUSES, REQUEST_TRANSITIONS } from '@/shared/contracts/domain';

export const REQUEST_LIMITS = { title: 120, body: 4000 } as const;

const body = z.string().trim().min(1, 'field.required').max(REQUEST_LIMITS.body, 'field.tooLong');

export const REQUEST_TARGET_TYPES = ['designs', 'materials'] as const;
export type RequestTargetType = (typeof REQUEST_TARGET_TYPES)[number];

export const requestCreateSchema = z
  .object({
    id: z.guid(),
    projectId: z.guid(),
    title: z.string().trim().max(REQUEST_LIMITS.title, 'field.tooLong').default(''),
    body,
    targetType: z.enum(REQUEST_TARGET_TYPES).nullable().default(null),
    targetId: z.guid().nullable().default(null),
  })
  .refine((v) => (v.targetType === null) === (v.targetId === null), {
    path: ['targetId'],
    message: 'field.invalid',
  });
export type RequestCreateInput = z.infer<typeof requestCreateSchema>;

export const requestEntrySchema = z.object({
  id: z.guid(),
  projectId: z.guid(),
  requestId: z.guid(),
  body,
});
export type RequestEntryInput = z.infer<typeof requestEntrySchema>;

export const requestStatusSchema = z
  .object({
    projectId: z.guid(),
    requestId: z.guid(),
    baseVersion: z.int().positive(),
    from: z.enum(REQUEST_STATUSES),
    to: z.enum(REQUEST_STATUSES),
  })
  .refine((v) => REQUEST_TRANSITIONS[v.from].includes(v.to), {
    path: ['to'],
    message: 'field.invalid',
  });
export type RequestStatusInput = z.infer<typeof requestStatusSchema>;

export const requestArchiveSchema = z.object({
  projectId: z.guid(),
  requestId: z.guid(),
  baseVersion: z.int().positive(),
  archived: z.boolean(),
});
export type RequestArchiveInput = z.infer<typeof requestArchiveSchema>;
