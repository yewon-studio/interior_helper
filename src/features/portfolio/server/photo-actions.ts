'use server';
import 'server-only';
import { revalidatePath } from 'next/cache';
import sharp from 'sharp';
import { z } from 'zod';
import { fail, ok, type ActionResult } from '@/shared/contracts/errors';
import { dbFail, parseInput } from '@/shared/lib/action';
import { createServerSupabase } from '@/shared/lib/supabase/server';
import { MAIN_ALL_MAX, MAIN_VISIBLE_MAX, PHOTO_MAX_BYTES, PHOTO_TYPES } from '../lib/photo-prep';
import { portfolioRoutes } from '../routes';
import {
  PORTFOLIO_SPACES,
  MAIN_PHOTO_ZONES,
  companyRefSchema,
  mainPhotoRefSchema,
  moveMainPhotoSchema,
  updateMainPhotoSchema,
  workPhotoToSlideSchema,
} from '../schema';
import { requirePortfolioLevel } from './access';
import { readPublicObject, removePublicObjects, uploadDirectVariants } from './public-copy';

function refresh(slug: string, workId?: string) {
  revalidatePath(portfolioRoutes.settings(slug));
  revalidatePath(portfolioRoutes.home(slug));
  if (workId) revalidatePath(portfolioRoutes.work(slug, workId));
}

async function readPhoto(form: FormData): Promise<ActionResult<Buffer>> {
  const file = form.get('file');
  if (!(file instanceof File) || file.size === 0)
    return fail('VALIDATION_FAILED', { fieldErrors: { file: ['field.required'] } });
  if (file.size > PHOTO_MAX_BYTES) return fail('FILE_TOO_LARGE');
  const bytes = Buffer.from(await file.arrayBuffer());
  let format: string | undefined;
  try {
    format = (await sharp(bytes, { limitInputPixels: false }).metadata()).format;
  } catch {
    return fail('FILE_CORRUPT');
  }
  if (!format || !(PHOTO_TYPES as readonly string[]).includes(format))
    return fail('FILE_TYPE_REJECTED');
  return ok(bytes);
}

const uploadMainSchema = companyRefSchema.extend({ zone: z.enum(MAIN_PHOTO_ZONES) });

export async function uploadMainPhoto(form: FormData): Promise<ActionResult<{ id: string }>> {
  const parsed = parseInput(uploadMainSchema, {
    companyId: form.get('companyId'),
    zone: form.get('zone') ?? 'unsorted',
  });
  if (!parsed.ok) return parsed.result;
  const { companyId, zone } = parsed.data;
  const auth = await requirePortfolioLevel(companyId, 'full');
  if (!auth.ok) return auth.error;
  const read = await readPhoto(form);
  if (!read.ok) return read;

  const supabase = await createServerSupabase();
  const { data: rows, error: listError } = await supabase
    .from('portfolio_main_photos')
    .select('zone, sort_order')
    .eq('company_id', companyId)
    .is('archived_at', null);
  if (listError) return dbFail('portfolio.main.list_failed', listError, { companyId });
  const all = rows ?? [];
  const visible = all.filter((r) => r.zone !== 'unsorted').length;
  if (all.length >= MAIN_ALL_MAX || (zone !== 'unsorted' && visible >= MAIN_VISIBLE_MAX))
    return fail('CONFLICT', { fieldErrors: { zone: ['field.mainPhotoLimit'] } });
  const nextOrder =
    Math.max(-1, ...all.filter((r) => r.zone === zone).map((r) => r.sort_order)) + 1;

  const up = await uploadDirectVariants(companyId, 'main', read.data);
  if (!up.ok) return up;
  const v = up.data;
  const { error } = await supabase.from('portfolio_main_photos').insert({
    id: v.imageId,
    company_id: companyId,
    zone,
    path: v.path,
    thumb_path: v.thumbPath,
    width: v.width,
    height: v.height,
    thumb_width: v.thumbWidth,
    thumb_height: v.thumbHeight,
    sort_order: nextOrder,
  });
  if (error) {
    await removePublicObjects([v.path, v.thumbPath]);
    return dbFail('portfolio.main.insert_failed', error, { companyId, objectId: v.imageId });
  }
  refresh(auth.a.slug);
  return ok({ id: v.imageId });
}

export async function updateMainPhoto(raw: unknown): Promise<ActionResult<{ version: number }>> {
  const parsed = parseInput(updateMainPhotoSchema, raw);
  if (!parsed.ok) return parsed.result;
  const v = parsed.data;
  const auth = await requirePortfolioLevel(v.companyId, 'full');
  if (!auth.ok) return auth.error;
  const supabase = await createServerSupabase();
  const { data: cur } = await supabase
    .from('portfolio_main_photos')
    .select('zone, also_case')
    .eq('id', v.photoId)
    .eq('company_id', v.companyId)
    .is('archived_at', null)
    .maybeSingle();
  if (!cur) return fail('NOT_FOUND');
  const zone = v.zone ?? cur.zone;
  const alsoCase = zone === 'slide' ? (v.alsoCase ?? cur.also_case) : false;
  if (zone !== cur.zone && zone !== 'unsorted' && cur.zone === 'unsorted') {
    const { count } = await supabase
      .from('portfolio_main_photos')
      .select('id', { count: 'exact', head: true })
      .eq('company_id', v.companyId)
      .is('archived_at', null)
      .neq('zone', 'unsorted');
    if ((count ?? 0) >= MAIN_VISIBLE_MAX)
      return fail('CONFLICT', { fieldErrors: { zone: ['field.mainPhotoLimit'] } });
  }
  const patch: {
    zone: typeof zone;
    also_case: boolean;
    caption?: string;
    sort_order?: number;
  } = { zone, also_case: alsoCase };
  if (v.caption !== undefined) patch.caption = v.caption;
  if (zone !== cur.zone) {
    const { data: last } = await supabase
      .from('portfolio_main_photos')
      .select('sort_order')
      .eq('company_id', v.companyId)
      .eq('zone', zone)
      .is('archived_at', null)
      .order('sort_order', { ascending: false })
      .limit(1)
      .maybeSingle();
    patch.sort_order = (last?.sort_order ?? -1) + 1;
  }
  const { data, error } = await supabase
    .from('portfolio_main_photos')
    .update(patch)
    .eq('id', v.photoId)
    .eq('company_id', v.companyId)
    .eq('version', v.baseVersion)
    .select('version')
    .maybeSingle();
  if (error) return dbFail('portfolio.main.update_failed', error, { objectId: v.photoId });
  if (!data) return fail('VERSION_CONFLICT');
  refresh(auth.a.slug);
  return ok({ version: data.version });
}

export async function moveMainPhoto(raw: unknown): Promise<ActionResult<void>> {
  const parsed = parseInput(moveMainPhotoSchema, raw);
  if (!parsed.ok) return parsed.result;
  const v = parsed.data;
  const auth = await requirePortfolioLevel(v.companyId, 'full');
  if (!auth.ok) return auth.error;
  const supabase = await createServerSupabase();
  const { data: me } = await supabase
    .from('portfolio_main_photos')
    .select('id, zone, sort_order, created_at')
    .eq('id', v.photoId)
    .eq('company_id', v.companyId)
    .is('archived_at', null)
    .maybeSingle();
  if (!me) return fail('NOT_FOUND');
  const { data: peers } = await supabase
    .from('portfolio_main_photos')
    .select('id, sort_order, created_at')
    .eq('company_id', v.companyId)
    .eq('zone', me.zone)
    .is('archived_at', null)
    .order('sort_order')
    .order('created_at');
  const list = peers ?? [];
  const i = list.findIndex((p) => p.id === me.id);
  const j = v.direction === 'earlier' ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= list.length) return ok(undefined);
  const next = [...list];
  [next[i], next[j]] = [next[j]!, next[i]!];
  for (let k = 0; k < next.length; k++) {
    const row = next[k]!;
    if (row.sort_order === k) continue;
    const { error } = await supabase
      .from('portfolio_main_photos')
      .update({ sort_order: k })
      .eq('id', row.id)
      .eq('company_id', v.companyId);
    if (error) return dbFail('portfolio.main.move_failed', error, { objectId: row.id });
  }
  refresh(auth.a.slug);
  return ok(undefined);
}

export async function archiveMainPhoto(raw: unknown): Promise<ActionResult<void>> {
  const parsed = parseInput(mainPhotoRefSchema, raw);
  if (!parsed.ok) return parsed.result;
  const v = parsed.data;
  const auth = await requirePortfolioLevel(v.companyId, 'full');
  if (!auth.ok) return auth.error;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('portfolio_main_photos')
    .update({ archived_at: new Date().toISOString() })
    .eq('id', v.photoId)
    .eq('company_id', v.companyId)
    .eq('version', v.baseVersion)
    .is('archived_at', null)
    .select('path, thumb_path')
    .maybeSingle();
  if (error) return dbFail('portfolio.main.archive_failed', error, { objectId: v.photoId });
  if (!data) return fail('VERSION_CONFLICT');
  await removePublicObjects([data.path, data.thumb_path]);
  refresh(auth.a.slug);
  return ok(undefined);
}

const uploadWorkPhotoSchema = z.object({
  companyId: z.uuid(),
  workId: z.uuid(),
  space: z.enum(PORTFOLIO_SPACES).nullable(),
  spaceLabel: z.string().trim().max(20, { message: 'field.tooLong' }),
  role: z.enum(['gallery', 'before', 'after']),
});

export async function uploadWorkPhoto(form: FormData): Promise<ActionResult<{ imageId: string }>> {
  const parsed = parseInput(uploadWorkPhotoSchema, {
    companyId: form.get('companyId'),
    workId: form.get('workId'),
    space: form.get('space') ? String(form.get('space')) : null,
    spaceLabel: String(form.get('spaceLabel') ?? ''),
    role: String(form.get('role') ?? 'gallery'),
  });
  if (!parsed.ok) return parsed.result;
  const v = parsed.data;
  const auth = await requirePortfolioLevel(v.companyId, 'works');
  if (!auth.ok) return auth.error;
  const supabase = await createServerSupabase();
  const { data: work } = await supabase
    .from('portfolio_works')
    .select('id')
    .eq('id', v.workId)
    .eq('company_id', v.companyId)
    .is('archived_at', null)
    .maybeSingle();
  if (!work) return fail('NOT_FOUND');
  const read = await readPhoto(form);
  if (!read.ok) return read;
  const up = await uploadDirectVariants(v.companyId, v.workId, read.data);
  if (!up.ok) return up;
  const d = up.data;
  const { error } = await supabase.from('portfolio_images').insert({
    id: d.imageId,
    company_id: v.companyId,
    work_id: v.workId,
    source_file_id: null,
    path: d.path,
    thumb_path: d.thumbPath,
    width: d.width,
    height: d.height,
    thumb_width: d.thumbWidth,
    thumb_height: d.thumbHeight,
    space: v.space,
    space_label: v.spaceLabel,
    role: v.role,
  });
  if (error) {
    await removePublicObjects([d.path, d.thumbPath]);
    return dbFail('portfolio.direct.insert_failed', error, { objectId: d.imageId });
  }
  refresh(auth.a.slug, v.workId);
  return ok({ imageId: d.imageId });
}

export async function copyWorkPhotoToSlide(raw: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = parseInput(workPhotoToSlideSchema, raw);
  if (!parsed.ok) return parsed.result;
  const { companyId, imageId } = parsed.data;
  const auth = await requirePortfolioLevel(companyId, 'full');
  if (!auth.ok) return auth.error;
  const supabase = await createServerSupabase();
  const { data: img } = await supabase
    .from('portfolio_images')
    .select('path, caption')
    .eq('id', imageId)
    .eq('company_id', companyId)
    .is('archived_at', null)
    .maybeSingle();
  if (!img) return fail('NOT_FOUND');

  const { data: rows, error: listError } = await supabase
    .from('portfolio_main_photos')
    .select('zone, sort_order')
    .eq('company_id', companyId)
    .is('archived_at', null);
  if (listError) return dbFail('portfolio.main.list_failed', listError, { companyId });
  const all = rows ?? [];
  const visible = all.filter((r) => r.zone !== 'unsorted').length;
  if (all.length >= MAIN_ALL_MAX || visible >= MAIN_VISIBLE_MAX)
    return fail('CONFLICT', { fieldErrors: { zone: ['field.mainPhotoLimit'] } });
  const nextOrder =
    Math.max(-1, ...all.filter((r) => r.zone === 'slide').map((r) => r.sort_order)) + 1;

  const bytes = await readPublicObject(img.path);
  if (!bytes) return fail('NOT_FOUND');
  const up = await uploadDirectVariants(companyId, 'main', bytes);
  if (!up.ok) return up;
  const v = up.data;
  const { error } = await supabase.from('portfolio_main_photos').insert({
    id: v.imageId,
    company_id: companyId,
    zone: 'slide',
    caption: img.caption ?? '',
    path: v.path,
    thumb_path: v.thumbPath,
    width: v.width,
    height: v.height,
    thumb_width: v.thumbWidth,
    thumb_height: v.thumbHeight,
    sort_order: nextOrder,
  });
  if (error) {
    await removePublicObjects([v.path, v.thumbPath]);
    return dbFail('portfolio.main.insert_failed', error, { companyId, objectId: v.imageId });
  }
  refresh(auth.a.slug);
  return ok({ id: v.imageId });
}
