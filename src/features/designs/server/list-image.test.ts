// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSupabaseFake } from '@/features/files/testing/supabase-fake';

vi.mock('@/shared/lib/supabase/server', () => ({ createServerSupabase: vi.fn() }));

import { createServerSupabase } from '@/shared/lib/supabase/server';
import { listDesigns } from './queries';

const projectId = '00000000-0000-4000-8000-0000000000b1';
const viewer = {
  projectId,
  companyId: 'c1',
  companySlug: 'studio',
  as: 'editor' as const,
  canConfirm: false,
};
const version = (version_no: number, file_id: string, mime: string | null) => ({
  version_no,
  file_id,
  files: mime ? { mime } : null,
});
const row = (
  id: string,
  design_previews: { file_id: string }[] = [],
  design_versions: ReturnType<typeof version>[] = [],
) => ({
  id,
  title: id,
  current_version: 2,
  is_public: true,
  confirm_state: 'none',
  updated_at: '2026-10-28T00:00:00Z',
  archived_at: null,
  space: null,
  is_main: false,
  sort_order: 0,
  design_previews,
  design_versions,
});

beforeEach(() => vi.clearAllMocks());

describe('도안 목록 이미지', () => {
  it('비교 이미지가 있으면 첫 이미지, 없으면 현재 버전 원본 이미지, CAD·볼 수 없는 파일은 없음', async () => {
    const fake = createSupabaseFake({
      designs: [
        {
          data: [
            row('d1', [{ file_id: 'p1' }, { file_id: 'p2' }], [version(2, 'png', 'image/png')]),
            row('d2', [], [version(1, 'old', 'image/png'), version(2, 'png', 'image/png')]),
            row('d3', [], [version(2, 'dwg', 'application/acad')]),
            row('d4', [], [version(2, 'hidden', null)]),
          ],
        },
      ],
    });
    vi.mocked(createServerSupabase).mockResolvedValue(fake.client as never);
    const { items } = await listDesigns(projectId, viewer);
    expect(items.map((d) => [d.id, d.previewFileId])).toEqual([
      ['d1', 'p1'],
      ['d2', 'png'],
      ['d3', null],
      ['d4', null],
    ]);
    expect(fake.calls).toHaveLength(1);
    expect(fake.hasOp('designs', 'is', ['design_previews.archived_at', null])).toBe(true);
    expect(
      fake.hasOp('designs', 'order', [
        'created_at',
        { referencedTable: 'design_previews', ascending: true },
      ]),
    ).toBe(true);
  });

  it('조회가 실패하면 빈 목록으로 삼키지 않고 오류를 낸다', async () => {
    const fake = createSupabaseFake({ designs: [{ error: { code: '42501' } }] });
    vi.mocked(createServerSupabase).mockResolvedValue(fake.client as never);
    await expect(listDesigns(projectId, viewer)).rejects.toThrow('designs.list:42501');
  });
});
