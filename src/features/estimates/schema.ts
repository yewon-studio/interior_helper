import { z } from 'zod';

const versionLabel = z.string().trim().min(1, 'required').max(40, 'tooLong:40');
const changeNote = z.string().trim().min(1, 'required').max(1000, 'tooLong:1000');

export const estimateCreateSchema = z.object({
  projectId: z.uuid(),
  id: z.uuid(),
  versionId: z.uuid(),
  title: z.string().trim().min(1, 'required').max(120, 'tooLong:120'),
  versionLabel,
  changeNote,
  fileId: z.uuid('fileRequired'),
  isPublic: z.boolean(),
});
export type EstimateCreateInput = z.infer<typeof estimateCreateSchema>;

export const estimateVersionAddSchema = z.object({
  projectId: z.uuid(),
  estimateId: z.uuid(),
  versionId: z.uuid(),
  versionLabel,
  changeNote,
  fileId: z.uuid('fileRequired'),
  isPublic: z.boolean(),
});
export type EstimateVersionAddInput = z.infer<typeof estimateVersionAddSchema>;

export const estimateVersionPublishSchema = z.object({
  projectId: z.uuid(),
  estimateId: z.uuid(),
  id: z.uuid(),
  baseVersion: z.number().int().positive(),
  isPublic: z.boolean(),
});

export const estimateArchiveSchema = z.object({
  projectId: z.uuid(),
  id: z.uuid(),
  baseVersion: z.number().int().positive(),
  archived: z.boolean(),
});

export function parseVersionNo(raw: string | string[] | undefined): number | undefined {
  const n = Number(Array.isArray(raw) ? raw[0] : raw);
  return Number.isInteger(n) && n >= 1 ? n : undefined;
}
