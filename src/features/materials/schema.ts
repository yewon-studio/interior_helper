import { z } from 'zod';
import { MATERIAL_SPACES } from '@/shared/contracts/domain';

const twoDecimals = (n: number) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6;

export const materialFieldsSchema = z.object({
  name: z.string().trim().min(1, 'required').max(120, 'tooLong:120'),
  category: z.string().trim().max(40, 'tooLong:40'),
  space: z.enum(MATERIAL_SPACES, 'select'),
  spec: z.string().trim().max(1000, 'tooLong:1000'),
  quantity: z
    .number('number')
    .min(0, 'nonNegative')
    .max(9_999_999_999.99, 'invalid')
    .refine(twoDecimals, 'decimal2')
    .nullable(),
  unit: z.string().trim().max(20, 'tooLong:20'),
  imageFileId: z.uuid('invalid').nullable(),
  locationNote: z.string().trim().max(200, 'tooLong:200'),
  description: z.string().trim().max(2000, 'tooLong:2000'),
});
export type MaterialFields = z.infer<typeof materialFieldsSchema>;

export const materialCreateSchema = materialFieldsSchema.extend({
  projectId: z.uuid(),
  id: z.uuid(),
  isPublic: z.boolean(),
});
export type MaterialCreateInput = z.infer<typeof materialCreateSchema>;

export const materialUpdateSchema = materialFieldsSchema.extend({
  projectId: z.uuid(),
  id: z.uuid(),
  baseVersion: z.number().int().positive(),
});
export type MaterialUpdateInput = z.infer<typeof materialUpdateSchema>;

export const materialPublishSchema = z.object({
  projectId: z.uuid(),
  id: z.uuid(),
  baseVersion: z.number().int().positive(),
  isPublic: z.boolean(),
});

export const materialArchiveSchema = z.object({
  projectId: z.uuid(),
  id: z.uuid(),
  baseVersion: z.number().int().positive(),
  archived: z.boolean(),
});

export const MATERIAL_CORE_FIELDS = [
  'name',
  'category',
  'space',
  'spec',
  'quantity',
  'unit',
  'imageFileId',
] as const satisfies readonly (keyof MaterialFields)[];

export function coreFieldsChanged(before: MaterialFields, after: MaterialFields): boolean {
  return MATERIAL_CORE_FIELDS.some((k) => (before[k] ?? null) !== (after[k] ?? null));
}

export interface MaterialFilter {
  category?: string;
  space?: (typeof MATERIAL_SPACES)[number];
  q?: string;
}

export function parseMaterialFilter(
  raw: Record<string, string | string[] | undefined>,
): MaterialFilter {
  const one = (v: string | string[] | undefined) =>
    (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
  const space = one(raw.space);
  return {
    category: one(raw.category)?.slice(0, 40),
    space: MATERIAL_SPACES.find((s) => s === space),
    q: one(raw.q)?.slice(0, 100),
  };
}

export function normalizeSearch(q: string): string {
  return q.replace(/\s+/g, ' ').trim();
}

export function ilikeValue(term: string): string {
  const like = term.replace(/[\\%_]/g, (c) => `\\${c}`);
  const quoted = like.replace(/[\\"]/g, (c) => `\\${c}`);
  return `"*${quoted}*"`;
}

export function materialSearchFilter(q: string | undefined): string | null {
  const term = q ? normalizeSearch(q) : '';
  if (!term) return null;
  const v = ilikeValue(term);
  return `name.ilike.${v},spec.ilike.${v}`;
}
