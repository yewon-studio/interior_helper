export interface EstimateListItem {
  id: string;
  title: string;
  updatedAt: string;
  archivedAt: string | null;
  versionCount: number;
  hasPublic: boolean;
  latest: { versionNo: number; versionLabel: string; isPublic: boolean; createdAt: string } | null;
}

export interface EstimateVersionItem {
  id: string;
  versionNo: number;
  versionLabel: string;
  changeNote: string;
  isPublic: boolean;
  publishedAt: string | null;
  createdAt: string;
  fileId: string;
  fileName: string | null;
  sizeBytes: number | null;
  sha256: string | null;
  version: number;
}

export interface EstimateDetail {
  id: string;
  title: string;
  archivedAt: string | null;
  version: number;
  versions: EstimateVersionItem[];
  selected: EstimateVersionItem | null;
}
