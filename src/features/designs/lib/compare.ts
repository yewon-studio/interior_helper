export const DEFAULT_POSITION = 50;

export function clampPosition(pos: number): number {
  if (!Number.isFinite(pos)) return DEFAULT_POSITION;
  return Math.min(100, Math.max(0, Math.round(pos * 10) / 10));
}

export function positionForKey(pos: number, key: string, shift: boolean): number | null {
  const step = shift ? 10 : 1;
  switch (key) {
    case 'ArrowLeft':
    case 'ArrowDown':
      return clampPosition(pos - step);
    case 'ArrowRight':
    case 'ArrowUp':
      return clampPosition(pos + step);
    case 'Home':
      return 0;
    case 'End':
      return 100;
    default:
      return null;
  }
}

export function positionFromPointer(clientX: number, left: number, width: number): number {
  if (width <= 0) return DEFAULT_POSITION;
  return clampPosition(((clientX - left) / width) * 100);
}

export function clipForPosition(pos: number): string {
  return `inset(0 ${100 - clampPosition(pos)}% 0 0)`;
}

export type CompareDisabledReason = 'needTwo' | 'unselected' | 'loadFailed' | 'denied';

export function compareDisabledReason(input: {
  candidateCount: number;
  a: string | null;
  b: string | null;
  denied: boolean;
  loadFailed: boolean;
}): CompareDisabledReason | null {
  if (input.candidateCount < 2) return 'needTwo';
  if (!input.a || !input.b || input.a === input.b) return 'unselected';
  if (input.denied) return 'denied';
  if (input.loadFailed) return 'loadFailed';
  return null;
}
