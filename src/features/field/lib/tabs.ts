import { FIELD_TABS, type FieldTab } from '@/shared/contracts/screens';

export interface TabFlags {
  showSchedule: boolean;
  showDesigns: boolean;
  showMaterials: boolean;
}

const FLAG: Record<FieldTab, keyof TabFlags> = {
  schedule: 'showSchedule',
  designs: 'showDesigns',
  materials: 'showMaterials',
};

export function visibleTabs(flags: TabFlags): FieldTab[] {
  return FIELD_TABS.filter((tab) => flags[FLAG[tab]]);
}

export function isFieldTab(value: string | null | undefined): value is FieldTab {
  return (FIELD_TABS as readonly string[]).includes(value ?? '');
}
