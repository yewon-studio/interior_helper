import type { PageTone } from '@/features/core/page-theme';
import type { MaterialSpace } from '@/shared/contracts/domain';
import type { FieldTab } from '@/shared/contracts/screens';

export interface FieldSiteCard {
  projectId: string;
  companyName: string;
  name: string;
  siteAddress: string | null;
  validFrom: string | null;
  validUntil: string | null;
  todayEvents: string[];
}

export interface FieldSiteDetail {
  projectId: string;
  companyId: string;
  name: string;
  siteAddress: string | null;
  pageTone: PageTone;
  tabs: FieldTab[];
  photoAutoPublic: boolean;
}

export interface FieldScheduleItem {
  id: string;
  title: string;
  description: string | null;
  startDate: string;
  startTime: string | null;
  endDate: string | null;
  endTime: string | null;
}

export interface FieldDesignPreview {
  fileId: string;
  label: string | null;
}

export interface FieldDesign {
  id: string;
  title: string;
  description: string | null;
  confirmedVersion: number;
  originalFileId: string | null;
  previews: FieldDesignPreview[];
}

export interface FieldMaterial {
  id: string;
  name: string;
  category: string | null;
  space: MaterialSpace;
  spec: string | null;
  quantity: number | null;
  unit: string | null;
  locationNote: string | null;
  imageFileId: string | null;
}

export interface FieldAccessSettings {
  showSchedule: boolean;
  showDesigns: boolean;
  showMaterials: boolean;
  photoAutoPublic: boolean;
}
