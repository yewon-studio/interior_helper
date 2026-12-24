// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSupabaseFake } from '@/features/files/testing/supabase-fake';

vi.mock('@/features/core', () => ({
  getAccessContext: vi.fn(),
  requireProjectAccess: vi.fn(),
}));
vi.mock('@/shared/lib/supabase/server', () => ({ createServerSupabase: vi.fn() }));
vi.mock('@/shared/lib/supabase/admin', () => ({ createAdminSupabase: vi.fn() }));
vi.mock('@/shared/lib/logger', () => ({
  logger: { warn: vi.fn(), info: vi.fn(), error: vi.fn(), debug: vi.fn() },
  newRef: () => 'ref1234567',
}));

import { getAccessContext } from '@/features/core';
import { createAdminSupabase } from '@/shared/lib/supabase/admin';
import { createServerSupabase } from '@/shared/lib/supabase/server';
import { createUploadIntent } from './actions';

const companyId = '00000000-0000-4000-8000-0000000000c1';

beforeEach(() => vi.clearAllMocks());

describe('createUploadIntent company_logo (B-16)', () => {
  const logoInput = {
    kind: 'company_logo' as const,
    projectId: null,
    companyId,
    fileName: 'logo.png',
    sizeBytes: 1000,
    mime: 'image/png',
  };
  const withRole = (role: string) =>
    vi.mocked(getAccessContext).mockResolvedValue({
      userId: 'u1',
      displayName: 'X',
      locale: 'ko',
      memberships: [{ companyId, slug: 's', name: 'S', role }],
      participations: [],
      areas: ['app'],
    } as never);

  it('owner·manager 만 허용, pm·알 수 없는 역할·비구성원은 FORBIDDEN', async () => {
    for (const role of ['pm', 'viewer', 'unknown']) {
      withRole(role);
      expect(await createUploadIntent(logoInput)).toMatchObject({ error: { code: 'FORBIDDEN' } });
    }
    vi.mocked(getAccessContext).mockResolvedValue({
      userId: 'u1',
      displayName: 'X',
      locale: 'ko',
      memberships: [],
      participations: [],
      areas: [],
    } as never);
    expect(await createUploadIntent(logoInput)).toMatchObject({ error: { code: 'FORBIDDEN' } });
    expect(createServerSupabase).not.toHaveBeenCalled();
  });

  it('manager 는 통과해 pending 행을 만든다', async () => {
    withRole('manager');
    const user = createSupabaseFake({ files: [{ error: null }] });
    const admin = createSupabaseFake({});
    (admin.storageApi as Record<string, unknown>).createSignedUploadUrl = vi.fn(async () => ({
      data: { token: 'tok' },
      error: null,
    }));
    vi.mocked(createServerSupabase).mockResolvedValue(user.client as never);
    vi.mocked(createAdminSupabase).mockReturnValue(admin.client as never);
    const res = await createUploadIntent(logoInput);
    expect(res).toMatchObject({ ok: true, data: { token: 'tok' } });
    expect(user.argOf('files', 'insert')?.[0]).toMatchObject({
      status: 'pending',
      kind: 'company_logo',
    });
  });
});
