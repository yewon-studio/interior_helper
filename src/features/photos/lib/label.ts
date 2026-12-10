import { toKstDate } from '@/shared/lib/dates';

export type PhotoLabelSource = {
  id: string;
  description?: string | null;
  captured_on?: string | null;
  created_at?: string | null;
};

export function photoLabel(p: PhotoLabelSource): string {
  const description = p.description?.trim();
  if (description) return description;
  if (p.captured_on) return p.captured_on;
  if (p.created_at) return toKstDate(p.created_at);
  return p.id.slice(0, 8);
}
