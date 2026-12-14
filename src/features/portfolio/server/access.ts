import 'server-only';
import { cache } from 'react';
import { getAccessContext } from '@/features/core';
import { fail, type ActionResult } from '@/shared/contracts/errors';
import { createServerSupabase } from '@/shared/lib/supabase/server';
import { portfolioLevel, type PortfolioLevel } from '../lib/access';

export interface PortfolioAccess {
  companyId: string;
  slug: string;
  userId: string;
  level: PortfolioLevel;
  myProjectIds: Set<string>;
  pendingRequest: 'works' | 'full' | null;
  isManager: boolean;
}

export const loadPortfolioAccess = cache(
  async (companyId: string): Promise<PortfolioAccess | null> => {
    const ctx = await getAccessContext();
    const m = ctx.memberships.find((x) => x.companyId === companyId);
    if (!m) return null;
    const isManager = m.role === 'owner' || m.role === 'manager';
    const myProjectIds = new Set(
      ctx.participations
        .filter((p) => p.companyId === companyId && p.role === 'pm')
        .map((p) => p.projectId),
    );
    if (isManager) {
      return {
        companyId,
        slug: m.slug,
        userId: ctx.userId,
        level: 'full',
        myProjectIds,
        pendingRequest: null,
        isManager,
      };
    }
    const supabase = await createServerSupabase();
    const [member, request] = await Promise.all([
      supabase
        .from('company_members')
        .select('portfolio_access')
        .eq('company_id', companyId)
        .eq('user_id', ctx.userId)
        .is('removed_at', null)
        .maybeSingle(),
      supabase
        .from('portfolio_access_requests')
        .select('level')
        .eq('company_id', companyId)
        .eq('user_id', ctx.userId)
        .eq('status', 'pending')
        .maybeSingle(),
    ]);
    const pending = request.data?.level;
    return {
      companyId,
      slug: m.slug,
      userId: ctx.userId,
      level: portfolioLevel(m.role, member.data?.portfolio_access),
      myProjectIds,
      pendingRequest: pending === 'works' || pending === 'full' ? pending : null,
      isManager,
    };
  },
);

export async function requirePortfolioLevel(
  companyId: string,
  need: 'works' | 'full',
): Promise<{ ok: true; a: PortfolioAccess } | { ok: false; error: ActionResult<never> }> {
  const a = await loadPortfolioAccess(companyId);
  if (!a) return { ok: false, error: fail('NOT_FOUND') };
  const okLevel = need === 'works' ? a.level !== 'none' : a.level === 'full';
  if (!okLevel) return { ok: false, error: fail('FORBIDDEN') };
  return { ok: true, a };
}
