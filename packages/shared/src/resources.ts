import { z } from 'zod';
import type { Subject, Syllabus } from './academic';
import {
  EXAM_SESSIONS,
  MAX_STUDENT_FILE_BYTES,
  QUALIFICATIONS,
  RESOURCE_AUTHORISATION_STATUSES,
  RESOURCE_AVAILABILITY_STATUSES,
  RESOURCE_SORT_OPTIONS,
  RESOURCE_SOURCE_TYPES,
  RESOURCE_STORAGE_KINDS,
  RESOURCE_TYPES,
  type Qualification,
  type ResourceAuthorisationStatus,
  type ResourceAvailabilityStatus,
  type ResourceSortOption,
  type ResourceSourceType,
  type ResourceStorageKind,
  type ResourceType,
} from './constants';
import { firebaseIdSchema } from './schemas';

export const PAPER_CODE_REGEX = /^[a-zA-Z0-9_./-]+$/;

export interface SafeExternalUrlResult {
  ok: boolean;
  url?: string;
  hostname?: string;
  error?: string;
}

export function validateSafeExternalUrl(raw: string): SafeExternalUrlResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'External URL is required.' };
  }
  if (trimmed.length > 2000) {
    return { ok: false, error: 'External URL must be 2000 characters or fewer.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Enter a valid full URL starting with https:// or http://.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      ok: false,
      error: 'Only https:// and http:// external URLs are permitted for security.',
    };
  }

  if (parsed.username || parsed.password) {
    return {
      ok: false,
      error: 'External URLs must not contain embedded usernames or passwords.',
    };
  }

  if (!parsed.hostname || parsed.hostname.length < 3) {
    return { ok: false, error: 'External URL must include a valid destination domain.' };
  }

  return {
    ok: true,
    url: parsed.toString(),
    hostname: parsed.hostname.toLowerCase(),
  };
}

export function extractUrlHostname(url: string | undefined): string | null {
  if (!url) return null;
  const check = validateSafeExternalUrl(url);
  return check.ok && check.hostname ? check.hostname : null;
}

export const safeExternalUrlSchema = z
  .string()
  .trim()
  .max(2000, 'External URL must be 2000 characters or fewer.')
  .superRefine((val, ctx) => {
    const res = validateSafeExternalUrl(val);
    if (!res.ok) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: res.error ?? 'Invalid external URL.',
      });
    }
  });

export const resourceSchema = z.object({
  id: firebaseIdSchema,
  userId: firebaseIdSchema,
  subjectId: firebaseIdSchema,
  subjectCode: z.string().trim().min(1).max(24),
  subjectName: z.string().trim().min(1).max(100),
  syllabusId: firebaseIdSchema.nullable(),
  syllabusCode: z.string().trim().max(32).optional(),
  resourceType: z.enum(RESOURCE_TYPES),
  title: z
    .string()
    .trim()
    .min(1, 'Resource title is required.')
    .max(200, 'Resource title must be 200 characters or fewer.'),
  paperCode: z
    .string()
    .trim()
    .max(32, 'Paper code must be 32 characters or fewer.')
    .regex(PAPER_CODE_REGEX, 'Paper code may only contain letters, numbers, ., _, -, and /.')
    .optional(),
  description: z
    .string()
    .trim()
    .max(500, 'Description must be 500 characters or fewer.')
    .optional(),
  year: z.number().int().min(1990).max(2040).optional(),
  session: z.enum(EXAM_SESSIONS).optional(),
  variant: z.string().trim().max(16, 'Variant must be 16 characters or fewer.').optional(),
  component: z.string().trim().max(32, 'Component must be 32 characters or fewer.').optional(),
  storageKind: z.enum(RESOURCE_STORAGE_KINDS),
  externalUrl: safeExternalUrlSchema.optional(),
  fileName: z.string().trim().max(180).optional(),
  mimeType: z.string().trim().max(80).optional(),
  fileSizeBytes: z.number().int().min(1).max(MAX_STUDENT_FILE_BYTES).optional(),
  sourceType: z.enum(RESOURCE_SOURCE_TYPES),
  authorisationStatus: z.enum(RESOURCE_AUTHORISATION_STATUSES),
  availabilityStatus: z.enum(RESOURCE_AVAILABILITY_STATUSES),
  isSampleData: z.boolean().default(false),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type Resource = z.infer<typeof resourceSchema>;

export const createResourceInputSchema = z
  .object({
    subjectId: firebaseIdSchema,
    syllabusId: firebaseIdSchema.nullable().default(null),
    resourceType: z.enum(RESOURCE_TYPES),
    title: z
      .string()
      .trim()
      .min(1, 'Resource title is required.')
      .max(200, 'Resource title must be 200 characters or fewer.'),
    paperCode: z
      .string()
      .trim()
      .max(32)
      .refine((v) => v === '' || PAPER_CODE_REGEX.test(v), {
        message: 'Paper code may only contain letters, numbers, ., _, -, and /.',
      })
      .optional(),
    description: z.string().trim().max(500).optional(),
    year: z.number().int().min(1990).max(2040).optional(),
    session: z.enum(EXAM_SESSIONS).optional(),
    variant: z.string().trim().max(16).optional(),
    component: z.string().trim().max(32).optional(),
    storageKind: z.enum(RESOURCE_STORAGE_KINDS),
    externalUrl: z.string().trim().max(2000).optional(),
    fileName: z.string().trim().max(180).optional(),
    mimeType: z.string().trim().max(80).optional(),
    fileSizeBytes: z.number().int().min(1).max(MAX_STUDENT_FILE_BYTES).optional(),
    sourceType: z.enum(RESOURCE_SOURCE_TYPES),
    authorisationStatus: z.enum(RESOURCE_AUTHORISATION_STATUSES),
    availabilityStatus: z.enum(RESOURCE_AVAILABILITY_STATUSES).default('available'),
    isSampleData: z.boolean().default(false),
  })
  .superRefine((data, ctx) => {
    if (data.storageKind === 'external_link') {
      const check = validateSafeExternalUrl(data.externalUrl ?? '');
      if (!check.ok) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['externalUrl'],
          message: check.error ?? 'Valid external URL is required for external link resources.',
        });
      }
    }
    if (data.storageKind === 'student_file') {
      if (!data.fileName || !data.fileName.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['fileName'],
          message: 'Please choose a PDF file to attach.',
        });
      }
      if (!data.fileSizeBytes || data.fileSizeBytes <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['fileSizeBytes'],
          message: 'Attached file must be non-empty and under 25 MB.',
        });
      }
    }
  });

export type CreateResourceInput = z.infer<typeof createResourceInputSchema>;

export const resourceBookmarkSchema = z.object({
  id: firebaseIdSchema,
  userId: firebaseIdSchema,
  resourceId: firebaseIdSchema,
  createdAt: z.string().datetime(),
});

export type ResourceBookmark = z.infer<typeof resourceBookmarkSchema>;

export const resourceCollectionSchema = z.object({
  id: firebaseIdSchema,
  userId: firebaseIdSchema,
  name: z
    .string()
    .trim()
    .min(1, 'Collection name is required.')
    .max(80, 'Collection name must be 80 characters or fewer.'),
  description: z
    .string()
    .trim()
    .max(240, 'Description must be 240 characters or fewer.')
    .optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type ResourceCollection = z.infer<typeof resourceCollectionSchema>;

export const createResourceCollectionInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Collection name is required.')
    .max(80, 'Collection name must be 80 characters or fewer.'),
  description: z.string().trim().max(240).optional(),
});

export type CreateResourceCollectionInput = z.infer<typeof createResourceCollectionInputSchema>;

export const resourceCollectionItemSchema = z.object({
  id: firebaseIdSchema,
  userId: firebaseIdSchema,
  collectionId: firebaseIdSchema,
  resourceId: firebaseIdSchema,
  createdAt: z.string().datetime(),
});

export type ResourceCollectionItem = z.infer<typeof resourceCollectionItemSchema>;

export const resourceActivitySchema = z.object({
  id: firebaseIdSchema,
  userId: firebaseIdSchema,
  resourceId: firebaseIdSchema,
  lastAccessedAt: z.string().datetime(),
  accessCount: z.number().int().min(1).max(1000000),
});

export type ResourceActivity = z.infer<typeof resourceActivitySchema>;

export const authorisedResourceImportItemSchema = z
  .object({
    subjectCode: z.string().trim().min(1).max(24),
    qualification: z.enum(QUALIFICATIONS).default('IGCSE'),
    syllabusCode: z.string().trim().max(32).optional(),
    resourceType: z.enum(RESOURCE_TYPES),
    title: z.string().trim().min(1).max(200),
    paperCode: z
      .string()
      .trim()
      .max(32)
      .refine((v) => v === '' || PAPER_CODE_REGEX.test(v), {
        message: 'Invalid paper code format.',
      })
      .optional(),
    description: z.string().trim().max(500).optional(),
    year: z.number().int().min(1990).max(2040).optional(),
    session: z.enum(EXAM_SESSIONS).optional(),
    variant: z.string().trim().max(16).optional(),
    component: z.string().trim().max(32).optional(),
    externalUrl: safeExternalUrlSchema.optional(),
    sourceType: z.enum(['authorised_external', 'user_upload']).default('authorised_external'),
    authorisationStatus: z
      .enum(['authorised', 'student_owned', 'unverified'])
      .default('authorised'),
  })
  .superRefine((item, ctx) => {
    if (item.sourceType === 'authorised_external' && !item.externalUrl) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['externalUrl'],
        message: 'Authorised external items require an https:// or http:// externalUrl.',
      });
    }
  });

export const authorisedResourceBundleSchema = z.object({
  resources: z.array(authorisedResourceImportItemSchema).min(1).max(50),
});

export type AuthorisedResourceBundle = z.infer<typeof authorisedResourceBundleSchema>;

export function buildResourceBookmarkDocId(userId: string, resourceId: string): string {
  return `bm_${userId.slice(0, 36)}_${resourceId.slice(0, 80)}`.slice(0, 128);
}

export function buildResourceCollectionItemDocId(collectionId: string, resourceId: string): string {
  return `ci_${collectionId.slice(0, 56)}_${resourceId.slice(0, 64)}`.slice(0, 128);
}

export function buildResourceActivityDocId(userId: string, resourceId: string): string {
  return `ra_${userId.slice(0, 36)}_${resourceId.slice(0, 80)}`.slice(0, 128);
}

export function assertValidResourceRelations(
  candidate: {
    userId: string;
    subjectId: string;
    syllabusId: string | null;
    storageKind: ResourceStorageKind;
    externalUrl?: string;
    fileName?: string;
    fileSizeBytes?: number;
  },
  subject: Subject | undefined,
  syllabus: Syllabus | null | undefined,
): void {
  if (!subject) {
    throw new Error('Selected subject does not exist.');
  }
  if (subject.userId !== candidate.userId) {
    throw new Error('Cannot attach a resource to another student account.');
  }
  if (candidate.syllabusId) {
    if (!syllabus) {
      throw new Error('Selected syllabus version does not exist.');
    }
    if (syllabus.userId !== candidate.userId || syllabus.subjectId !== subject.id) {
      throw new Error('Selected syllabus does not belong to the chosen subject.');
    }
  }
  if (candidate.storageKind === 'external_link') {
    const urlCheck = validateSafeExternalUrl(candidate.externalUrl ?? '');
    if (!urlCheck.ok) {
      throw new Error(urlCheck.error ?? 'External link URL is invalid.');
    }
  }
  if (candidate.storageKind === 'student_file') {
    if (!candidate.fileName?.trim() || !candidate.fileSizeBytes || candidate.fileSizeBytes <= 0) {
      throw new Error('Student-owned PDF resources require valid file metadata.');
    }
  }
}

export interface ResourceFilterState {
  search: string;
  viewTab: 'all' | 'bookmarked' | 'recent';
  subjectId: string;
  year: string;
  session: string;
  variant: string;
  component: string;
  resourceType: string;
  collectionId: string;
  sortBy: ResourceSortOption;
}

export const DEFAULT_RESOURCE_FILTERS: ResourceFilterState = {
  search: '',
  viewTab: 'all',
  subjectId: 'all',
  year: 'all',
  session: 'all',
  variant: 'all',
  component: 'all',
  resourceType: 'all',
  collectionId: 'all',
  sortBy: 'year_desc',
};

export interface ResourceQueryContext {
  bookmarkedIds: Set<string>;
  recentTimestampByResourceId: Map<string, string>;
  collectionResourceIds: Set<string> | null;
}

export function filterAndSortResources(
  resources: Resource[],
  filters: ResourceFilterState,
  context: ResourceQueryContext,
): Resource[] {
  const query = filters.search.trim().toLowerCase();

  const filtered = resources.filter((item) => {
    if (filters.viewTab === 'bookmarked' && !context.bookmarkedIds.has(item.id)) {
      return false;
    }
    if (filters.viewTab === 'recent' && !context.recentTimestampByResourceId.has(item.id)) {
      return false;
    }
    if (
      filters.collectionId !== 'all' &&
      context.collectionResourceIds &&
      !context.collectionResourceIds.has(item.id)
    ) {
      return false;
    }
    if (filters.subjectId !== 'all' && item.subjectId !== filters.subjectId) {
      return false;
    }
    if (filters.year !== 'all' && String(item.year ?? '') !== filters.year) {
      return false;
    }
    if (filters.session !== 'all' && (item.session ?? '') !== filters.session) {
      return false;
    }
    if (
      filters.variant !== 'all' &&
      (item.variant ?? '').trim().toLowerCase() !== filters.variant.trim().toLowerCase()
    ) {
      return false;
    }
    if (
      filters.component !== 'all' &&
      (item.component ?? '').trim().toLowerCase() !== filters.component.trim().toLowerCase()
    ) {
      return false;
    }
    if (filters.resourceType !== 'all' && item.resourceType !== filters.resourceType) {
      return false;
    }
    if (query) {
      const haystacks = [
        item.title,
        item.paperCode ?? '',
        item.subjectName,
        item.subjectCode,
        item.syllabusCode ?? '',
        item.component ?? '',
        item.description ?? '',
      ];
      const matches = haystacks.some((text) => text.toLowerCase().includes(query));
      if (!matches) return false;
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    if (filters.viewTab === 'recent' || filters.sortBy === 'recent') {
      const ra = context.recentTimestampByResourceId.get(a.id) ?? a.updatedAt;
      const rb = context.recentTimestampByResourceId.get(b.id) ?? b.updatedAt;
      const cmp = rb.localeCompare(ra);
      if (cmp !== 0) return cmp;
    }

    switch (filters.sortBy) {
      case 'year_desc': {
        const ya = a.year ?? -1;
        const yb = b.year ?? -1;
        if (yb !== ya) return yb - ya;
        return a.title.localeCompare(b.title);
      }
      case 'year_asc': {
        const ya = a.year ?? 99999;
        const yb = b.year ?? 99999;
        if (ya !== yb) return ya - yb;
        return a.title.localeCompare(b.title);
      }
      case 'title_asc':
        return a.title.localeCompare(b.title);
      case 'code_asc': {
        const ca = a.paperCode ?? a.subjectCode;
        const cb = b.paperCode ?? b.subjectCode;
        const cmp = ca.localeCompare(cb);
        return cmp !== 0 ? cmp : a.title.localeCompare(b.title);
      }
      case 'recent':
      default:
        return b.updatedAt.localeCompare(a.updatedAt) || a.title.localeCompare(b.title);
    }
  });

  return sorted;
}

export interface PaginatedResult<T> {
  pageItems: T[];
  totalItems: number;
  totalPages: number;
  currentPage: number;
  startIndex: number;
  endIndex: number;
}

export function paginateItems<T>(items: T[], page: number, pageSize: number): PaginatedResult<T> {
  const safePageSize = Math.max(1, pageSize);
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const startOffset = (currentPage - 1) * safePageSize;
  const pageItems = items.slice(startOffset, startOffset + safePageSize);
  const startIndex = totalItems === 0 ? 0 : startOffset + 1;
  const endIndex = startOffset + pageItems.length;

  return {
    pageItems,
    totalItems,
    totalPages,
    currentPage,
    startIndex,
    endIndex,
  };
}

export function formatFileSizeBytes(bytes: number | undefined): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export interface OriginalSampleResourceSeed {
  key: string;
  subjectCode: string;
  qualification: Qualification;
  resourceType: ResourceType;
  title: string;
  paperCode: string;
  description: string;
  year: number;
  session: 'Feb/Mar' | 'May/Jun' | 'Oct/Nov';
  variant: string;
  component: string;
  storageKind: ResourceStorageKind;
  sourceType: ResourceSourceType;
  authorisationStatus: ResourceAuthorisationStatus;
  availabilityStatus: ResourceAvailabilityStatus;
}

/**
 * Original, non-copyrighted example resource metadata for local workflow testing.
 * Never fabricates official Cambridge codes or links to unauthorised mirrors.
 */
export const ORIGINAL_SAMPLE_RESOURCES: OriginalSampleResourceSeed[] = [
  {
    key: 'ex_math_ws_1',
    subjectCode: 'EXAMPLE-MATH',
    qualification: 'IGCSE',
    resourceType: 'formula_sheet',
    title: 'Algebra & Linear Equations Reference Sheet (Original Example)',
    paperCode: 'EX-MATH-FS1',
    description:
      'Original example formula reference illustrating resource filtering, bookmarking, and syllabus linking.',
    year: 2025,
    session: 'May/Jun',
    variant: '1',
    component: 'Practice Set A',
    storageKind: 'metadata_only',
    sourceType: 'original_sample',
    authorisationStatus: 'student_owned',
    availabilityStatus: 'available',
  },
  {
    key: 'ex_math_qp_1',
    subjectCode: 'EXAMPLE-MATH',
    qualification: 'IGCSE',
    resourceType: 'question_paper',
    title: 'Diagnostic Algebraic Practice Questions (Original Example)',
    paperCode: 'EX-MATH-QP1',
    description:
      'Original non-Cambridge sample metadata record demonstrating paper code search and attempt tracking.',
    year: 2024,
    session: 'Oct/Nov',
    variant: '2',
    component: 'Paper 2 (Example)',
    storageKind: 'metadata_only',
    sourceType: 'original_sample',
    authorisationStatus: 'student_owned',
    availabilityStatus: 'unavailable',
  },
  {
    key: 'ex_cs_notes_1',
    subjectCode: 'EXAMPLE-CS',
    qualification: 'IGCSE',
    resourceType: 'personal_note',
    title: 'Boolean Logic & Truth Tables Summary (Original Example)',
    paperCode: 'EX-CS-NOTE1',
    description:
      'Original study note placeholder ready to link with Mistake Intelligence and personal collections.',
    year: 2025,
    session: 'Feb/Mar',
    variant: '1',
    component: 'Theory Unit',
    storageKind: 'metadata_only',
    sourceType: 'original_sample',
    authorisationStatus: 'student_owned',
    availabilityStatus: 'available',
  },
  {
    key: 'ex_phys_ms_1',
    subjectCode: 'EXAMPLE-PHYS',
    qualification: 'IGCSE',
    resourceType: 'mark_scheme',
    title: 'Mechanics Calculation Checklist (Original Example)',
    paperCode: 'EX-PHYS-MS1',
    description:
      'Original step-by-step unit check guide demonstrating mark-scheme resource type filtering.',
    year: 2024,
    session: 'May/Jun',
    variant: '3',
    component: 'Structured',
    storageKind: 'metadata_only',
    sourceType: 'original_sample',
    authorisationStatus: 'student_owned',
    availabilityStatus: 'available',
  },
  {
    key: 'ex_ol_math_1',
    subjectCode: 'EXAMPLE-OL-MATH',
    qualification: 'O-Level',
    resourceType: 'formula_sheet',
    title: 'Coordinate Geometry Formula Guide (Original Example)',
    paperCode: 'EX-OL-MATH-FS1',
    description: 'Original O-Level example formula sheet for testing qualification-scoped filters.',
    year: 2025,
    session: 'Oct/Nov',
    variant: '1',
    component: 'Paper 1 (Example)',
    storageKind: 'metadata_only',
    sourceType: 'original_sample',
    authorisationStatus: 'student_owned',
    availabilityStatus: 'available',
  },
];

export { RESOURCE_SORT_OPTIONS };
