const MB = 1024 * 1024;
const GB = 1024 * MB;

export function mbToBytes(mb: number): number {
  return Math.floor(mb * MB);
}

export function bytesToMb(bytes: number): number {
  return Math.round((bytes / MB) * 10) / 10;
}

export function gbToBytes(gb: number | null): number | null {
  return gb === null ? null : Math.floor(gb * GB);
}

export function bytesToGb(bytes: number | null): number | null {
  return bytes === null ? null : Math.round((bytes / GB) * 10) / 10;
}

export function formatBytes(bytes: number): string {
  if (bytes >= GB) return `${(bytes / GB).toFixed(1)} GB`;
  if (bytes >= MB) return `${(bytes / MB).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

export function usagePercent(used: number, quota: number | null): number | null {
  if (!quota) return null;
  return Math.min(100, Math.round((used / quota) * 100));
}
