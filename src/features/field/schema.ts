import { z } from 'zod';

export const fieldAccessSchema = z.object({
  projectId: z.uuid(),
  showSchedule: z.boolean(),
  showDesigns: z.boolean(),
  showMaterials: z.boolean(),
  photoAutoPublic: z.boolean(),
});
export type FieldAccessInput = z.infer<typeof fieldAccessSchema>;
