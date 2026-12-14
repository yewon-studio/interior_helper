import { z } from 'zod';
import { BODY_FONTS, FOOTER_TONES, PORTFOLIO_TONES, TITLE_FONTS } from './brand';
import { canHide, cleanLabels, LABEL_KEYS, LABEL_MAX, type LabelKey } from './lib/labels';
import { checkSns, cleanSnsList, SNS_MAX } from './lib/sns';

export const PORTFOLIO_SPACES = [
  'living',
  'kitchen',
  'bathroom',
  'bedroom',
  'entrance',
  'balcony',
  'utility',
  'common',
  'other',
  'bedroom_a',
  'bedroom_b',
  'bedroom_c',
  'bedroom_d',
  'bathroom_a',
  'bathroom_b',
  'bathroom_c',
  'dressing',
] as const;
export type PortfolioSpace = (typeof PORTFOLIO_SPACES)[number];

const uuid = z.uuid();
const version = z.coerce.number().int().positive();

export const areaLabelSchema = z
  .string()
  .trim()
  .max(30, { message: 'field.tooLong' })
  .refine((v) => !/[0-9]+\s*(호|번지|-)/.test(v), { message: 'field.areaTooDetailed' });

export const workFieldsSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, { message: 'field.required' })
    .max(80, { message: 'field.tooLong' }),
  areaLabel: areaLabelSchema,
  sizePyeong: z.coerce.number().positive().max(9999).nullable(),
  spaces: z.array(z.enum(PORTFOLIO_SPACES)).max(PORTFOLIO_SPACES.length),
  completedOn: z.iso.date().nullable(),
  durationWeeks: z.coerce.number().int().min(1).max(104).nullable(),
  summary: z.string().trim().max(1000, { message: 'field.tooLong' }),
});

export const createWorkSchema = workFieldsSchema.extend({
  id: uuid,
  companyId: uuid,
  projectId: uuid.nullable(),
});

export const updateWorkSchema = workFieldsSchema.partial().extend({
  companyId: uuid,
  workId: uuid,
  baseVersion: version,
  coverImageId: uuid.nullable().optional(),
  sortOrder: z.number().int().min(0).max(9999).optional(),
  isFeatured: z.boolean().optional(),
});

export const workStatusSchema = z.object({
  companyId: uuid,
  workId: uuid,
  baseVersion: version,
  status: z.enum(['draft', 'published']),
});

export const companyRefSchema = z.object({ companyId: uuid });
export const workRefSchema = z.object({ companyId: uuid, workId: uuid, baseVersion: version });

export const addImagesSchema = z.object({
  companyId: uuid,
  workId: uuid,
  items: z
    .array(
      z.object({
        sourceFileId: uuid,
        space: z.enum(PORTFOLIO_SPACES).nullable(),
        spaceLabel: z.string().trim().max(20, { message: 'field.tooLong' }).default(''),
        role: z.enum(['gallery', 'before', 'after']).default('gallery'),
        caption: z.string().trim().max(120, { message: 'field.tooLong' }).default(''),
      }),
    )
    .min(1)
    .max(20),
});

export const imageRefSchema = z.object({ companyId: uuid, imageId: uuid, baseVersion: version });

export const updateImageSchema = imageRefSchema.extend({
  space: z.enum(PORTFOLIO_SPACES).nullable().optional(),
  spaceLabel: z.string().trim().max(20, { message: 'field.tooLong' }).optional(),
  caption: z.string().trim().max(120, { message: 'field.tooLong' }).optional(),
  role: z.enum(['gallery', 'before', 'after']).optional(),
});

export const portfolioSettingsSchema = z.object({
  companyId: uuid,
  baseVersion: version.nullable(),
  isPublic: z.boolean(),
  intro: z.string().trim().max(300, { message: 'field.tooLong' }),
  contactPhone: z
    .string()
    .trim()
    .regex(/^[0-9+() -]{7,20}$/, { message: 'field.invalid' })
    .nullable(),
  contactUrl: z
    .string()
    .trim()
    .max(300)
    .regex(/^https:\/\//, { message: 'field.httpsOnly' })
    .nullable(),
  pageTone: z.enum(PORTFOLIO_TONES),
  businessName: z.string().trim().max(100, { message: 'field.tooLong' }),
  representative: z.string().trim().max(50, { message: 'field.tooLong' }),
  businessRegNo: z
    .string()
    .trim()
    .regex(/^[0-9]{3}-[0-9]{2}-[0-9]{5}$/, { message: 'field.businessRegNo' })
    .nullable(),
  address: z.string().trim().max(200, { message: 'field.tooLong' }),
  csHours: z.string().trim().max(60, { message: 'field.tooLong' }),
  featuredLimit: z.coerce
    .number()
    .int()
    .min(1, { message: 'field.featuredLimitRange' })
    .max(6, { message: 'field.featuredLimitRange' }),
  footerSlogan: z.string().trim().max(60, { message: 'field.tooLong' }),
  contactEmail: z
    .string()
    .trim()
    .max(120)
    .regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, { message: 'field.email' })
    .nullable(),
  mailOrderNo: z.string().trim().max(40, { message: 'field.tooLong' }).nullable(),
  snsLinks: z
    .array(z.string())
    .max(SNS_MAX, { message: 'field.snsMax' })
    .superRefine((list, ctx) => {
      list.forEach((u, i) => {
        if (u.trim() && !checkSns(u).ok)
          ctx.addIssue({ code: 'custom', path: [i], message: 'field.snsInvalid' });
      });
    })
    .transform((list) => cleanSnsList(list)),
  footerTone: z.enum(FOOTER_TONES),
  worksLayout: z.enum(['gallery', 'carousel', 'list']),
  galleryFilter: z.boolean(),
  carouselPer: z.union([z.literal(3), z.literal(4)]),
  logoHidden: z.boolean(),
  logoOnly: z.boolean(),
  titleLogo: z.boolean(),
  pageLabels: z
    .object(
      Object.fromEntries(
        LABEL_KEYS.map((k) => [k, z.union([z.string(), z.literal(false)]).optional()]),
      ) as Record<LabelKey, z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodLiteral<false>]>>>,
    )
    .superRefine((o, ctx) => {
      for (const k of LABEL_KEYS) {
        const v = o[k];
        if (v === false && !canHide(k))
          ctx.addIssue({ code: 'custom', path: [k], message: 'field.required' });
        if (typeof v === 'string' && [...v.trim()].length > LABEL_MAX[k])
          ctx.addIssue({ code: 'custom', path: [k], message: 'field.tooLong' });
      }
    })
    .transform((o) => cleanLabels(o)),
  titleFont: z.enum(TITLE_FONTS),
  bodyFont: z.enum(BODY_FONTS),
  titleWeight: z.union([z.literal(400), z.literal(500), z.literal(600)]),
  mobileWorksLayout: z.enum(['gallery', 'carousel', 'list']).nullable(),
  mobileGalleryCols: z.union([z.literal(1), z.literal(2)]),
});

export function weeksBetween(start: string | null, end: string | null): number | null {
  if (!start || !end) return null;
  const days = (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000 + 1;
  if (!Number.isFinite(days) || days < 1) return null;
  return Math.min(104, Math.ceil(days / 7));
}

export const adminSiteNameSchema = z.object({
  companyId: uuid,
  siteName: z.string().trim().max(60, { message: 'field.tooLong' }),
});
export const adminBusinessLockSchema = z.object({ companyId: uuid, locked: z.boolean() });

export const MAIN_PHOTO_ZONES = ['slide', 'case', 'unsorted'] as const;

export const workPhotoToSlideSchema = companyRefSchema.extend({ imageId: uuid });

export const mainPhotoRefSchema = z.object({
  companyId: uuid,
  photoId: uuid,
  baseVersion: version,
});

export const updateMainPhotoSchema = mainPhotoRefSchema.extend({
  zone: z.enum(MAIN_PHOTO_ZONES).optional(),
  alsoCase: z.boolean().optional(),
  caption: z.string().trim().max(120, { message: 'field.tooLong' }).optional(),
});

export const moveMainPhotoSchema = z.object({
  companyId: uuid,
  photoId: uuid,
  direction: z.enum(['earlier', 'later']),
});
