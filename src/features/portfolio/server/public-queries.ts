import 'server-only';
import { cache } from 'react';
import { z } from 'zod';
import { logger } from '@/shared/lib/logger';
import { createServerSupabase } from '@/shared/lib/supabase/server';
import { parsePortfolio, parseWork } from '../lib/parse';

const SLUG = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/;

export const getPublicPortfolio = cache(async (slug: string) => {
  const s = decodeURIComponent(slug).trim().toLowerCase();
  if (!SLUG.test(s)) return null;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('get_public_portfolio', { p_slug: s });
  if (error) {
    logger.warn('portfolio.public.list_failed', { dbCode: error.code });
    return null;
  }
  return parsePortfolio(data);
});

export const getPublicWork = cache(async (slug: string, workId: string) => {
  const s = decodeURIComponent(slug).trim().toLowerCase();
  if (!SLUG.test(s) || !z.guid().safeParse(workId).success) return null;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('get_public_portfolio_work', {
    p_slug: s,
    p_work: workId,
  });
  if (error) {
    logger.warn('portfolio.public.work_failed', { dbCode: error.code, objectId: workId });
    return null;
  }
  return parseWork(data);
});
