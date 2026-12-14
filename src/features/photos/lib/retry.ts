export const AUTO_RETRY_DELAYS_MS = [1000, 3000] as const;

export interface RetryOptions<T> {
  shouldRetry(result: T): boolean;
  delays?: readonly number[];
  sleep?: (ms: number) => Promise<void>;
  onRetry?: (attempt: number) => void;
}

const defaultSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export async function withRetry<T>(fn: () => Promise<T>, opts: RetryOptions<T>): Promise<T> {
  const delays = opts.delays ?? AUTO_RETRY_DELAYS_MS;
  const sleep = opts.sleep ?? defaultSleep;
  for (let attempt = 0; ; attempt++) {
    const last = attempt >= delays.length;
    try {
      const result = await fn();
      if (last || !opts.shouldRetry(result)) return result;
    } catch (e) {
      if (last) throw e;
    }
    opts.onRetry?.(attempt + 1);
    await sleep(delays[attempt]!);
  }
}
