import 'server-only';

export const FAILURE_MIN_MS = 700;
export const FAILURE_JITTER_MS = 150;

export function remainingDelay(
  startedAt: number,
  now: number,
  random: number,
  minMs = FAILURE_MIN_MS,
  jitterMs = FAILURE_JITTER_MS,
): number {
  const target = minMs + Math.floor(Math.max(0, Math.min(1, random)) * jitterMs);
  return Math.max(0, target - (now - startedAt));
}

export async function levelFailureTiming(startedAt: number): Promise<void> {
  const wait = remainingDelay(startedAt, Date.now(), Math.random());
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
}
