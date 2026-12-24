// @vitest-environment node
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { THUMB_WIDTH } from '@/shared/contracts/domain';
import { VIEW_EDGE } from './image-variants';
import { inspectAndNormalize } from './process';

const noise = (width: number, height: number) =>
  sharp({
    create: {
      width,
      height,
      channels: 3,
      background: '#888',
      noise: { type: 'gaussian', mean: 128, sigma: 40 },
    },
  });

async function ready(kind: Parameters<typeof inspectAndNormalize>[0], name: string, b: Buffer) {
  const r = await inspectAndNormalize(kind, name, b);
  if (r.status !== 'ready') throw new Error(r.reason);
  return r;
}

describe('inspectAndNormalize 변환본', () => {
  it('자재·도안 이미지는 640px·1600px WebP 를 만든다', async () => {
    const png = await noise(2400, 1200).png().toBuffer();
    for (const kind of ['material_image', 'design_preview', 'design_original'] as const) {
      const r = await ready(kind, 'a.png', png);
      expect(r.thumb).toMatchObject({ width: THUMB_WIDTH, height: 320 });
      expect(r.view).toMatchObject({ width: VIEW_EDGE, height: 800 });
      expect((await sharp(r.view!.bytes).metadata()).format).toBe('webp');
    }
  });

  it('세로 이미지의 화면용은 긴 변이 1600px 을 넘지 않는다', async () => {
    const r = await ready('design_preview', 'a.png', await noise(1000, 2000).png().toBuffer());
    expect(r.view).toMatchObject({ width: 800, height: VIEW_EDGE });
  });

  it('투명 배경을 유지한다', async () => {
    const png = await sharp({
      create: { width: 900, height: 900, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .composite([{ input: await noise(400, 400).png().toBuffer() }])
      .png()
      .toBuffer();
    const r = await ready('material_image', 'a.png', png);
    expect((await sharp(r.thumb!.bytes).metadata()).hasAlpha).toBe(true);
  });

  it('원본보다 커지는 변환본은 만들지 않는다', async () => {
    const tiny = await sharp({ create: { width: 4, height: 4, channels: 3, background: '#fff' } })
      .webp({ quality: 1 })
      .toBuffer();
    const r = await ready('material_image', 'a.webp', tiny);
    expect(r.view === undefined || r.view.bytes.length < r.bytes.length).toBe(true);
  });

  it('WebP 로 만들 수 없을 만큼 긴 도안도 받아들이고 변환본만 생략한다', async () => {
    const r = await ready('design_original', 'a.png', await noise(640, 17000).png().toBuffer());
    expect(r.thumb).toBeUndefined();
    expect(r.view).toBeDefined();
  });

  it('로고는 변환본이 없고, 변환본 종류는 직접 올릴 수 없다', async () => {
    const png = await noise(200, 200).png().toBuffer();
    const logo = await ready('company_logo', 'a.png', png);
    expect(logo.thumb).toBeUndefined();
    expect(logo.view).toBeUndefined();
    expect(await inspectAndNormalize('image_view', 'a.webp', png)).toEqual({
      status: 'rejected',
      reason: 'type',
    });
  });
});
