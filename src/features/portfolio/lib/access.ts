import type { MemberRole } from '@/shared/contracts/domain';

export const PORTFOLIO_LEVELS = ['none', 'works', 'full'] as const;
export type PortfolioLevel = (typeof PORTFOLIO_LEVELS)[number];

export function normalizeLevel(v: unknown): PortfolioLevel {
  return v === 'works' || v === 'full' ? v : 'none';
}

export function portfolioLevel(role: MemberRole, memberAccess: unknown): PortfolioLevel {
  if (role === 'owner' || role === 'manager') return 'full';
  return normalizeLevel(memberAccess);
}

export type PortfolioAction =
  | 'settings'
  | 'publish'
  | 'feature'
  | 'reorder'
  | 'createWork'
  | 'editWork';

export function canDo(level: PortfolioLevel, action: PortfolioAction): boolean {
  if (level === 'full') return true;
  if (level === 'works') return action === 'createWork' || action === 'editWork';
  return false;
}

export function canEditWork(
  level: PortfolioLevel,
  work: { status: 'draft' | 'published'; projectId: string | null },
  myProjectIds: ReadonlySet<string>,
): boolean {
  if (level === 'full') return true;
  if (level !== 'works') return false;
  return work.status === 'draft' && work.projectId !== null && myProjectIds.has(work.projectId);
}

export function requestableLevels(level: PortfolioLevel): ('works' | 'full')[] {
  if (level === 'none') return ['works', 'full'];
  if (level === 'works') return ['full'];
  return [];
}
