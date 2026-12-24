import { FILE_RULES, type DerivedFileKind, type FileKind } from '@/shared/contracts/domain';

export type UploadKind = Exclude<FileKind, DerivedFileKind>;
export type DetectedFormat =
  | 'pdf'
  | 'dwg'
  | 'dxf'
  | 'skp'
  | '3ds'
  | 'ole'
  | 'obj'
  | 'fbx'
  | '3dm'
  | 'png'
  | 'jpeg'
  | 'webp'
  | 'tiff'
  | 'heic'
  | 'psd'
  | 'ps';
export type RejectReason = 'type' | 'size' | 'corrupt' | 'pixels';

export const SNIFF_BYTES = 512;

const EXT_FORMATS: Record<string, readonly DetectedFormat[]> = {
  '.pdf': ['pdf'],
  '.dwg': ['dwg'],
  '.dxf': ['dxf'],
  '.skp': ['skp'],
  '.3ds': ['3ds'],
  '.max': ['ole'],
  '.rvt': ['ole'],
  '.obj': ['obj'],
  '.fbx': ['fbx'],
  '.3dm': ['3dm'],
  '.png': ['png'],
  '.jpg': ['jpeg'],
  '.jpeg': ['jpeg'],
  '.webp': ['webp'],
  '.tif': ['tiff'],
  '.tiff': ['tiff'],
  '.heic': ['heic'],
  '.heif': ['heic'],
  '.psd': ['psd'],
  '.ai': ['pdf', 'ps'],
};

export const IMAGE_FORMATS: readonly DetectedFormat[] = ['png', 'jpeg', 'webp'];

export const FORMAT_MIME: Record<DetectedFormat, string> = {
  pdf: 'application/pdf',
  dwg: 'image/vnd.dwg',
  dxf: 'image/vnd.dxf',
  skp: 'application/vnd.sketchup.skp',
  '3ds': 'application/x-3ds',
  ole: 'application/octet-stream',
  obj: 'model/obj',
  fbx: 'application/octet-stream',
  '3dm': 'model/vnd.3dm',
  png: 'image/png',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  tiff: 'image/tiff',
  heic: 'image/heic',
  psd: 'image/vnd.adobe.photoshop',
  ps: 'application/postscript',
};

export const PREVIEWABLE_FORMATS: readonly DetectedFormat[] = ['pdf', 'png', 'jpeg', 'webp'];

export function extOf(fileName: string): string {
  const i = fileName.lastIndexOf('.');
  return i < 0 ? '' : fileName.slice(i).toLowerCase();
}

export function checkNameAndSize(
  kind: UploadKind,
  fileName: string,
  sizeBytes: number,
): Extract<RejectReason, 'type' | 'size'> | null {
  const rule = FILE_RULES[kind];
  if (!rule.exts.includes(extOf(fileName))) return 'type';
  if (sizeBytes <= 0 || sizeBytes > rule.maxBytes) return 'size';
  return null;
}

const startsWith = (b: Uint8Array, sig: number[], at = 0) =>
  b.length >= at + sig.length && sig.every((v, i) => b[at + i] === v);
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));
const utf16le = (s: string) => [...s].flatMap((c) => [c.charCodeAt(0), 0]);

function includesSeq(b: Uint8Array, seq: number[], limit: number): boolean {
  const end = Math.min(b.length, limit) - seq.length;
  for (let i = 0; i <= end; i++) if (seq.every((v, j) => b[i + j] === v)) return true;
  return false;
}

const HEIF_BRANDS = ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'mif1', 'msf1'];

function textHead(b: Uint8Array): string | null {
  const n = Math.min(b.length, SNIFF_BYTES);
  for (let i = 0; i < n; i++) if (b[i] === 0) return null;
  return String.fromCharCode(...b.subarray(0, n)).replace(/^\uFEFF|^\xEF\xBB\xBF/, '');
}

export function sniffFormat(bytes: Uint8Array): DetectedFormat | null {
  if (startsWith(bytes, ascii('%PDF-'))) return 'pdf';
  if (startsWith(bytes, ascii('%!PS'))) return 'ps';
  if (
    startsWith(bytes, ascii('AC10')) ||
    startsWith(bytes, ascii('AC1.')) ||
    startsWith(bytes, ascii('AC2.'))
  )
    return 'dwg';
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png';
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'jpeg';
  if (startsWith(bytes, ascii('RIFF')) && startsWith(bytes, ascii('WEBP'), 8)) return 'webp';
  if (startsWith(bytes, [0x49, 0x49, 0x2a, 0x00]) || startsWith(bytes, [0x4d, 0x4d, 0x00, 0x2a]))
    return 'tiff';
  if (startsWith(bytes, ascii('ftyp'), 4)) {
    const brand = String.fromCharCode(...bytes.subarray(8, 12));
    if (HEIF_BRANDS.includes(brand)) return 'heic';
  }
  if (startsWith(bytes, ascii('8BPS'))) return 'psd';
  if (startsWith(bytes, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) return 'ole';
  if (startsWith(bytes, ascii('Kaydara FBX Binary'))) return 'fbx';
  if (startsWith(bytes, ascii('3D Geometry File Format'))) return '3dm';
  if (startsWith(bytes, ascii('AutoCAD Binary DXF'))) return 'dxf';
  if (includesSeq(bytes, utf16le('SketchUp Model'), SNIFF_BYTES)) return 'skp';
  if (startsWith(bytes, [0x4d, 0x4d]) && startsWith(bytes, [0x02, 0x00], 6)) return '3ds';
  const text = textHead(bytes);
  if (text !== null) {
    if (/^\s*0\s*\r?\n\s*SECTION\b/.test(text)) return 'dxf';
    if (/^\s*;\s*FBX/.test(text)) return 'fbx';
    if (/^\s*(#|v |vt |vn |vp |o |g |f |s |mtllib |usemtl )/m.test(text)) return 'obj';
  }
  return null;
}

export function formatMatches(kind: UploadKind, fileName: string, format: DetectedFormat | null) {
  if (!format) return false;
  const ext = extOf(fileName);
  return (EXT_FORMATS[ext] ?? []).includes(format) && FILE_RULES[kind].exts.includes(ext);
}

export function storagePath(
  companyId: string,
  projectId: string | null,
  kind: FileKind,
  fileId: string,
  ext: string,
): string {
  return `company/${companyId}/project/${projectId ?? '_'}/${kind}/${fileId}${ext}`;
}

export function sizeParts(bytes: number): { unit: 'kb' | 'mb'; value: string } {
  if (bytes < 1024 * 1024)
    return { unit: 'kb', value: String(Math.max(1, Math.round(bytes / 1024))) };
  return { unit: 'mb', value: (bytes / 1024 / 1024).toFixed(1).replace(/\.0$/, '') };
}

export function exifDateToYmd(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const m = /^(\d{4})[:-](\d{2})[:-](\d{2})/.exec(value.trim());
  if (!m || m[1] === '0000') return undefined;
  return `${m[1]}-${m[2]}-${m[3]}`;
}
