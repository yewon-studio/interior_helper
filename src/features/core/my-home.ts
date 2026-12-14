export type ProgressState = 'unknown' | 'before' | 'during' | 'after' | 'done';

export interface ConstructionProgress {
  state: ProgressState;
  percent: number | null;
  dayNo: number | null;
  totalDays: number | null;
  daysLeft: number | null;
  daysToStart: number | null;
}

const DAY = 86_400_000;
const toUtc = (ymd: string) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return Date.UTC(y!, (m ?? 1) - 1, d ?? 1);
};
const diff = (a: string, b: string) => Math.round((toUtc(b) - toUtc(a)) / DAY);

export function constructionProgress(
  p: { startDate: string | null; endDate: string | null; status: string },
  today: string,
): ConstructionProgress {
  const none = { percent: null, dayNo: null, totalDays: null, daysLeft: null, daysToStart: null };
  if (p.status === 'completed') {
    const totalDays = p.startDate && p.endDate ? diff(p.startDate, p.endDate) + 1 : null;
    return { ...none, state: 'done', percent: 100, totalDays };
  }
  if (!p.startDate || !p.endDate || p.endDate < p.startDate) return { ...none, state: 'unknown' };
  const totalDays = diff(p.startDate, p.endDate) + 1;
  if (today < p.startDate) {
    return {
      ...none,
      state: 'before',
      percent: 0,
      totalDays,
      daysToStart: diff(today, p.startDate),
      daysLeft: diff(today, p.endDate),
    };
  }
  if (today > p.endDate) {
    return { ...none, state: 'after', percent: 100, totalDays };
  }
  const dayNo = diff(p.startDate, today) + 1;
  return {
    ...none,
    state: 'during',
    totalDays,
    dayNo,
    daysLeft: diff(today, p.endDate),
    percent: Math.min(99, Math.max(1, Math.round((dayNo / totalDays) * 100))),
  };
}
