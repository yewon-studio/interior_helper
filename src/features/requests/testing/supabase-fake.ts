import { vi } from 'vitest';

export type FakeResult = {
  data?: unknown;
  error?: { code?: string; message?: string } | null;
  count?: number | null;
};
export interface FakeCall {
  table: string;
  ops: { op: string; args: unknown[] }[];
}

const CHAIN_OPS = [
  'select',
  'insert',
  'update',
  'upsert',
  'eq',
  'neq',
  'in',
  'is',
  'lte',
  'gte',
  'lt',
  'gt',
  'or',
  'ilike',
  'order',
  'limit',
  'range',
  'not',
  'filter',
  'match',
  'contains',
] as const;

export function createSupabaseFake(script: Record<string, FakeResult[]>) {
  const calls: FakeCall[] = [];
  const from = (table: string) => {
    const call: FakeCall = { table, ops: [] };
    calls.push(call);
    const take = (): FakeResult => {
      const queue = script[table];
      if (!queue || queue.length === 0) throw new Error(`fake: ${table} 에 준비된 결과가 없습니다`);
      return queue.shift()!;
    };
    const settle = () => Promise.resolve({ data: null, error: null, ...take() });
    const builder: Record<string, unknown> = {};
    for (const op of CHAIN_OPS) {
      builder[op] = (...args: unknown[]) => {
        call.ops.push({ op, args });
        return builder;
      };
    }
    builder.maybeSingle = () => {
      call.ops.push({ op: 'maybeSingle', args: [] });
      return settle();
    };
    builder.single = () => {
      call.ops.push({ op: 'single', args: [] });
      return settle();
    };
    builder.then = (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) =>
      settle().then(resolve, reject);
    return builder;
  };
  const rpc = (fn: string, args?: unknown) => {
    const builder = from(`rpc:${fn}`) as Record<string, unknown>;
    calls[calls.length - 1]!.ops.push({ op: 'rpc', args: [args] });
    return builder;
  };
  const client = { from: vi.fn(from), rpc: vi.fn(rpc) };
  const opsOf = (table: string, index = 0) =>
    calls.filter((c) => c.table === table)[index]?.ops ?? [];
  const argOf = (table: string, op: string, index = 0) =>
    opsOf(table, index).find((o) => o.op === op)?.args;
  return { client, calls, opsOf, argOf };
}

export class NotFoundSignal extends Error {
  constructor() {
    super('NEXT_NOT_FOUND');
  }
}
