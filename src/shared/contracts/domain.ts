export const MEMBER_ROLES = ['owner', 'manager', 'pm'] as const;
export type MemberRole = (typeof MEMBER_ROLES)[number];

export const PARTICIPANT_ROLES = ['pm', 'customer', 'field'] as const;
export type ParticipantRole = (typeof PARTICIPANT_ROLES)[number];

export const PROJECT_STATUSES = ['planned', 'active', 'on_hold', 'completed'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const CONFIRM_STATES = ['none', 'confirmed', 'needs_reconfirm'] as const;
export type ConfirmState = (typeof CONFIRM_STATES)[number];

export const REQUEST_STATUSES = ['open', 'in_progress', 'resolved'] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];
export const REQUEST_TRANSITIONS: Record<RequestStatus, RequestStatus[]> = {
  open: ['in_progress', 'resolved'],
  in_progress: ['resolved', 'open'],
  resolved: ['in_progress'],
};

export const MATERIAL_SPACES = [
  'living',
  'kitchen',
  'bathroom',
  'bedroom',
  'entrance',
  'balcony',
  'utility',
  'common',
  'other',
  'bedroom_a',
  'bedroom_b',
  'bedroom_c',
  'bedroom_d',
  'bathroom_a',
  'bathroom_b',
  'bathroom_c',
  'dressing',
  'all_bedrooms',
  'all',
] as const;
export type MaterialSpace = (typeof MATERIAL_SPACES)[number];

export const DESIGN_SPACE_OPTIONS = [
  'entrance',
  'living',
  'kitchen',
  'bedroom_a',
  'bedroom_b',
  'bedroom_c',
  'bedroom_d',
  'bathroom_a',
  'bathroom_b',
  'bathroom_c',
  'dressing',
  'balcony',
  'utility',
  'other',
] as const satisfies readonly MaterialSpace[];

export const MATERIAL_SPACE_OPTIONS = [
  ...DESIGN_SPACE_OPTIONS.slice(0, -1),
  'all_bedrooms',
  'common',
  'all',
  'other',
] as const satisfies readonly MaterialSpace[];

export const SPACE_GROUPS = {
  bedroom: ['bedroom', 'bedroom_a', 'bedroom_b', 'bedroom_c', 'bedroom_d'],
  bathroom: ['bathroom', 'bathroom_a', 'bathroom_b', 'bathroom_c'],
} as const satisfies Record<string, readonly MaterialSpace[]>;

export const PHOTO_PHASES = [
  'before_demolition',
  'demolition',
  'plumbing',
  'electrical',
  'carpentry',
  'tile',
  'paint',
  'film',
  'wallpaper',
  'flooring',
  'furniture',
  'lighting',
  'finishing',
  'other',
] as const;
export type PhotoPhase = (typeof PHOTO_PHASES)[number];

export const HOME_SECTION_KEYS = ['overview', 'recent', 'schedule', 'documents'] as const;
export type HomeSectionKey = (typeof HOME_SECTION_KEYS)[number];
export type HomeSections = { key: HomeSectionKey; visible: boolean }[];

export const FILE_KINDS = [
  'design_original',
  'design_preview',
  'material_image',
  'estimate_pdf',
  'photo_original',
  'photo_thumb',
  'company_logo',
  'image_thumb',
  'image_view',
] as const;
export type FileKind = (typeof FILE_KINDS)[number];

export const DERIVED_FILE_KINDS = ['photo_thumb', 'image_thumb', 'image_view'] as const;
export type DerivedFileKind = (typeof DERIVED_FILE_KINDS)[number];

export const FILE_RULES: Record<
  Exclude<FileKind, DerivedFileKind>,
  { exts: string[]; mimes: string[]; maxBytes: number }
> = {
  design_original: {
    exts: [
      '.dwg',
      '.dxf',
      '.skp',
      '.3ds',
      '.max',
      '.obj',
      '.fbx',
      '.3dm',
      '.rvt',
      '.jpg',
      '.jpeg',
      '.png',
      '.webp',
      '.tif',
      '.tiff',
      '.heic',
      '.heif',
      '.pdf',
      '.ai',
      '.psd',
    ],
    mimes: [
      'application/octet-stream',
      'application/pdf',
      'application/postscript',
      'image/vnd.dwg',
      'image/vnd.dxf',
      'application/acad',
      'application/x-dwg',
      'application/vnd.sketchup.skp',
      'application/x-3ds',
      'model/obj',
      'model/vnd.3dm',
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/tiff',
      'image/heic',
      'image/heif',
      'image/vnd.adobe.photoshop',
    ],
    maxBytes: 50 * 1024 * 1024,
  },
  design_preview: {
    exts: ['.png', '.jpg', '.jpeg', '.webp'],
    mimes: ['image/png', 'image/jpeg', 'image/webp'],
    maxBytes: 20 * 1024 * 1024,
  },
  material_image: {
    exts: ['.png', '.jpg', '.jpeg', '.webp'],
    mimes: ['image/png', 'image/jpeg', 'image/webp'],
    maxBytes: 20 * 1024 * 1024,
  },
  estimate_pdf: { exts: ['.pdf'], mimes: ['application/pdf'], maxBytes: 20 * 1024 * 1024 },
  photo_original: {
    exts: ['.png', '.jpg', '.jpeg', '.webp'],
    mimes: ['image/png', 'image/jpeg', 'image/webp'],
    maxBytes: 20 * 1024 * 1024,
  },
  company_logo: {
    exts: ['.png', '.jpg', '.jpeg', '.webp'],
    mimes: ['image/png', 'image/jpeg', 'image/webp'],
    maxBytes: 1 * 1024 * 1024,
  },
};
export const IMAGE_MAX_PIXELS = 40_000_000;
export const PHOTO_BATCH_MAX = 20;
export const THUMB_WIDTH = 640;
export const FILE_IMAGE_SIZES = ['thumb', 'view'] as const;
export type FileImageSize = (typeof FILE_IMAGE_SIZES)[number];
export const PDF_PREVIEW_MAX_EDGE = 2400;

export const INVITE_TTL_HOURS = 72;
export const SIGNUP_RATE_LIMIT = { perIpPerHour: 5 };
export const LOGIN_RATE_LIMIT = { perIpPer15Min: 30, perEmailPer15Min: 10 };
export const PASSWORD_RULE = { min: 10, max: 72 };
export const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/;
export const RESERVED_SLUGS = [
  'app',
  'portal',
  'field',
  'api',
  'admin',
  'login',
  'signup',
  'invite',
  'auth',
  'settings',
  'www',
  'static',
  'assets',
] as const;

export const BUSINESS_TZ = 'Asia/Seoul';
export const LOCALES = ['ko', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'ko';

export const PAGE_SIZE = 30;
