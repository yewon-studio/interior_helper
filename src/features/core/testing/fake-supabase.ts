export type Call = [method: string, ...args: unknown[]];

export interface Query {
  table: string;
  calls: Call[];
}

export interface FakeResult {
  data?: unknown;
  error?: { code?: string; message?: string; status?: number } | null;
  count?: number | null;
}

export type Responder = (q: Query) => FakeResult | undefined;

export function called(q: Query, method: string, ...args: unknown[]): boolean {
  return q.calls.some(
    ([m, ...a]) => m === method && args.every((v, i) => JSON.stringify(a[i]) === JSON.stringify(v)),
  );
}

export function callOf(q: Query, method: string): Call | undefined {
  return q.calls.find(([m]) => m === method);
}

export function createFakeSupabase(respond: Responder, auth: Record<string, unknown> = {}) {
  const queries: Query[] = [];

  const build = (q: Query): unknown => {
    queries.push(q);
    const proxy: unknown = new Proxy(
      {},
      {
        get(_t, prop) {
          if (prop === 'then') {
            const r = respond(q) ?? {};
            const value = { data: r.data ?? null, error: r.error ?? null, count: r.count ?? null };
            return (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) =>
              Promise.resolve(value).then(res, rej);
          }
          return (...args: unknown[]) => {
            q.calls.push([String(prop), ...args]);
            return proxy;
          };
        },
      },
    );
    return proxy;
  };

  const client = {
    from: (table: string) => build({ table, calls: [] }),
    rpc: (name: string, args?: unknown) => build({ table: `rpc:${name}`, calls: [['args', args]] }),
    auth,
  };

  return {
    client,
    queries,
    of: (table: string) => queries.filter((q) => q.table === table),
  };
}
