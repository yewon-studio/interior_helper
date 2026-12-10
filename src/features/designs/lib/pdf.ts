import { PDF_PREVIEW_MAX_EDGE } from '@/shared/contracts/domain';

type PdfJs = typeof import('pdfjs-dist');
let loader: Promise<PdfJs> | null = null;

export function loadPdfJs(): Promise<PdfJs> {
  loader ??= import('pdfjs-dist').then((pdfjs) => {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url,
    ).toString();
    return pdfjs;
  });
  return loader;
}

export type PdfFailure = 'password' | 'page' | 'failed';
export class PdfError extends Error {
  constructor(readonly reason: PdfFailure) {
    super(reason);
  }
}

export async function openPdf(bytes: ArrayBuffer) {
  const pdfjs = await loadPdfJs();
  try {
    return await pdfjs.getDocument({ data: new Uint8Array(bytes) }).promise;
  } catch (e) {
    if (e instanceof Error && e.name === 'PasswordException') throw new PdfError('password');
    throw new PdfError('failed');
  }
}

export function scaleForMaxEdge(width: number, height: number, maxEdge = PDF_PREVIEW_MAX_EDGE) {
  return maxEdge / Math.max(width, height);
}

export async function renderPdfPageToPng(bytes: ArrayBuffer, pageNo: number): Promise<Blob> {
  const doc = await openPdf(bytes);
  try {
    if (pageNo < 1 || pageNo > doc.numPages) throw new PdfError('page');
    const page = await doc.getPage(pageNo);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: scaleForMaxEdge(base.width, base.height) });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    await page.render({ canvas, viewport }).promise;
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new PdfError('failed');
    return blob;
  } finally {
    void doc.loadingTask.destroy();
  }
}

export async function fetchFileBytes(url: string): Promise<ArrayBuffer> {
  const res = await fetch(url, { credentials: 'same-origin' });
  if (!res.ok) throw new PdfError('failed');
  return res.arrayBuffer();
}
