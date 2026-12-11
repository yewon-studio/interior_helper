export const CONVERT_EXTS = ['.gif', '.bmp'] as const;
export const MAX_EDGE = 4000;
export const JPEG_QUALITY = 0.9;

const KEEP_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export function extOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot >= 0 ? name.slice(dot).toLowerCase() : '';
}

export function needsConversion(f: { name: string; type: string }): boolean {
  const ext = extOf(f.name);
  return (
    (CONVERT_EXTS as readonly string[]).includes(ext) ||
    f.type === 'image/gif' ||
    f.type === 'image/bmp'
  );
}

export interface PrepPlan {
  redraw: boolean;
  width: number;
  height: number;
  type: string;
  name: string;
}

export function planImagePrep(
  f: { name: string; type: string },
  size: { width: number; height: number },
): PrepPlan {
  const convert = needsConversion(f);
  const longest = Math.max(size.width, size.height);
  const scale = longest > MAX_EDGE ? MAX_EDGE / longest : 1;
  const type = convert || !KEEP_TYPES.has(f.type) ? 'image/jpeg' : f.type;
  const base = f.name.slice(0, f.name.length - extOf(f.name).length) || 'photo';
  return {
    redraw: convert || scale < 1,
    width: Math.max(1, Math.round(size.width * scale)),
    height: Math.max(1, Math.round(size.height * scale)),
    type,
    name: convert ? `${base}.jpg` : f.name,
  };
}

export interface DrawDeps {
  decode(file: File): Promise<{ width: number; height: number; close(): void } & CanvasImageSource>;
  draw(
    image: CanvasImageSource,
    width: number,
    height: number,
    type: string,
    quality: number,
  ): Promise<Blob>;
}

export const browserDrawDeps: DrawDeps = {
  decode: (file) => createImageBitmap(file, { imageOrientation: 'from-image' }),
  async draw(image, width, height, type, quality) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas');
    if (type === 'image/jpeg') {
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, width, height);
    }
    ctx.drawImage(image, 0, 0, width, height);
    return new Promise((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), type, quality),
    );
  },
};

export async function prepareImage(
  file: File,
  deps: DrawDeps = browserDrawDeps,
): Promise<{ ok: true; file: File } | { ok: false; reason: 'corrupt' }> {
  let image: Awaited<ReturnType<DrawDeps['decode']>>;
  try {
    image = await deps.decode(file);
  } catch {
    return { ok: false, reason: 'corrupt' };
  }
  try {
    const plan = planImagePrep(file, image);
    if (!plan.redraw) return { ok: true, file };
    const blob = await deps.draw(image, plan.width, plan.height, plan.type, JPEG_QUALITY);
    return { ok: true, file: new File([blob], plan.name, { type: plan.type }) };
  } catch {
    return { ok: false, reason: 'corrupt' };
  } finally {
    image.close();
  }
}
