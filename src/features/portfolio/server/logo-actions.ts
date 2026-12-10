'use server';
import 'server-only';
import { revalidatePath } from 'next/cache';
import sharp from 'sharp';
import { fail, ok, type ActionResult } from '@/shared/contracts/errors';
import { dbFail, parseInput } from '@/shared/lib/action';
import { newRef } from '@/shared/lib/logger';
import { createServerSupabase } from '@/shared/lib/supabase/server';
import { LOGO_MAX_BYTES, LOGO_TYPES } from '../lib/logo';
import { portfolioRoutes } from '../routes';
import { companyRefSchema } from '../schema';
import { requirePortfolioLevel } from './access';
import { removePublicObjects, uploadCustomLogo } from './public-copy';
import { buildPublicVariants } from './public-variants';

function refresh(slug: string) {
  revalidatePath(portfolioRoutes.settings(slug));
  revalidatePath(portfolioRoutes.home(slug));
}

export async function uploadPortfolioLogo(
  form: FormData,
): Promise<ActionResult<{ logoPath: string }>> {
  const parsed = parseInput(companyRefSchema, { companyId: form.get('companyId') });
  if (!parsed.ok) return parsed.result;
  const { companyId } = parsed.data;
  const auth = await requirePortfolioLevel(companyId, 'full');
  if (!auth.ok) return auth.error;

  const file = form.get('file');
  if (!(file instanceof File) || file.size === 0)
    return fail('VALIDATION_FAILED', { fieldErrors: { file: ['field.required'] } });
  if (file.size > LOGO_MAX_BYTES) return fail('FILE_TOO_LARGE');
  const bytes = Buffer.from(await file.arrayBuffer());
  let format: string | undefined;
  try {
    format = (await sharp(bytes, { limitInputPixels: false }).metadata()).format;
  } catch {
    return fail('FILE_CORRUPT');
  }
  if (!format || !(LOGO_TYPES as readonly string[]).includes(format))
    return fail('FILE_TYPE_REJECTED');
  const v = await buildPublicVariants(bytes);
  if (v.status === 'rejected')
    return fail(v.reason === 'pixels' ? 'FILE_TOO_LARGE' : 'FILE_CORRUPT');

  const supabase = await createServerSupabase();
  const { data: current } = await supabase
    .from('company_portfolios')
    .select('custom_logo_path')
    .eq('company_id', companyId)
    .maybeSingle();

  const logoPath = await uploadCustomLogo(companyId, v.thumb);
  if (!logoPath) return fail('INTERNAL', { ref: newRef() });

  const { error } = current
    ? await supabase
        .from('company_portfolios')
        .update({ custom_logo_path: logoPath })
        .eq('company_id', companyId)
    : await supabase
        .from('company_portfolios')
        .insert({ company_id: companyId, custom_logo_path: logoPath });
  if (error) {
    await removePublicObjects([logoPath]);
    return dbFail('portfolio.custom_logo.save_failed', error, { companyId });
  }
  if (current?.custom_logo_path) await removePublicObjects([current.custom_logo_path]);
  refresh(auth.a.slug);
  return ok({ logoPath });
}

export async function removePortfolioLogo(raw: unknown): Promise<ActionResult<void>> {
  const parsed = parseInput(companyRefSchema, raw);
  if (!parsed.ok) return parsed.result;
  const { companyId } = parsed.data;
  const auth = await requirePortfolioLevel(companyId, 'full');
  if (!auth.ok) return auth.error;
  const supabase = await createServerSupabase();
  const { data: current } = await supabase
    .from('company_portfolios')
    .select('custom_logo_path')
    .eq('company_id', companyId)
    .maybeSingle();
  if (!current?.custom_logo_path) return ok(undefined);
  const { error } = await supabase
    .from('company_portfolios')
    .update({ custom_logo_path: null })
    .eq('company_id', companyId);
  if (error) return dbFail('portfolio.custom_logo.remove_failed', error, { companyId });
  await removePublicObjects([current.custom_logo_path]);
  refresh(auth.a.slug);
  return ok(undefined);
}
