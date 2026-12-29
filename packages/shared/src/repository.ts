import { z } from 'zod';
import {
  EXAM_BOARDS,
  EXAM_SESSIONS,
  EXAM_SESSION_CODES,
  QUALIFICATIONS,
  REPOSITORY_ACCESS_PERMISSIONS,
  REPOSITORY_AVAILABILITY_STATUSES,
  REPOSITORY_FILE_FORMATS,
  REPOSITORY_PROVIDER_TYPES,
  REPOSITORY_RESOURCE_TYPES,
  SOURCE_ADAPTER_KEYS,
  SOURCE_AVAILABILITY_STATUSES,
  SUBJECT_GROUPS,
  type ExamBoard,
  type ExamSession,
  type Qualification,
  type RepositoryProviderType,
  type RepositoryResourceType,
  type SourceAdapterKey,
} from './constants';
import { safeExternalUrlSchema, validateSafeExternalUrl } from './resources';
import { firebaseIdSchema } from './schemas';

export const REPOSITORY_CODE_REGEX = /^[a-zA-Z0-9_./-]+$/;

function toSegment(value: string, maxLength = 32): string {
  const cleaned = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return (cleaned || 'item').slice(0, maxLength);
}

export const catalogueQualificationSchema = z.object({
  id: firebaseIdSchema,
  board: z.enum(EXAM_BOARDS),
  qualification: z.enum(QUALIFICATIONS),
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().min(1).max(320),
  displayOrder: z.number().int().min(0).max(50),
  isActive: z.boolean().default(true),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type CatalogueQualification = z.infer<typeof catalogueQualificationSchema>;

export const createCatalogueQualificationSchema = z.object({
  board: z.enum(EXAM_BOARDS).default('Cambridge International'),
  qualification: z.enum(QUALIFICATIONS),
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().min(1).max(320),
  displayOrder: z.coerce.number().int().min(0).max(50).default(1),
  isActive: z.boolean().default(true),
});
export type CreateCatalogueQualificationInput = z.infer<typeof createCatalogueQualificationSchema>;

export const catalogueSubjectSchema = z.object({
  id: firebaseIdSchema,
  qualificationId: firebaseIdSchema,
  board: z.enum(EXAM_BOARDS),
  qualification: z.enum(QUALIFICATIONS),
  subjectCode: z.string().trim().min(1).max(24).regex(REPOSITORY_CODE_REGEX),
  subjectName: z.string().trim().min(1).max(120),
  subjectGroup: z.enum(SUBJECT_GROUPS),
  officialInfoUrl: safeExternalUrlSchema.optional(),
  isActive: z.boolean().default(true),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type CatalogueSubject = z.infer<typeof catalogueSubjectSchema>;

export const createCatalogueSubjectSchema = z.object({
  qualificationId: firebaseIdSchema,
  board: z.enum(EXAM_BOARDS).default('Cambridge International'),
  qualification: z.enum(QUALIFICATIONS),
  subjectCode: z
    .string()
    .trim()
    .min(1, 'Syllabus/subject code is required.')
    .max(24)
    .regex(
      REPOSITORY_CODE_REGEX,
      'Subject code may only contain letters, numbers, ., _, -, and /.',
    ),
  subjectName: z.string().trim().min(1, 'Subject name is required.').max(120),
  subjectGroup: z.enum(SUBJECT_GROUPS).default('Other'),
  officialInfoUrl: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .refine((v) => !v || validateSafeExternalUrl(v).ok, {
      message: 'Official info URL must start with https:// or http://.',
    }),
  isActive: z.boolean().default(true),
});
export type CreateCatalogueSubjectInput = z.infer<typeof createCatalogueSubjectSchema>;

export const catalogueSyllabusSchema = z.object({
  id: firebaseIdSchema,
  qualificationId: firebaseIdSchema,
  subjectId: firebaseIdSchema,
  board: z.enum(EXAM_BOARDS),
  qualification: z.enum(QUALIFICATIONS),
  subjectCode: z.string().trim().min(1).max(24),
  syllabusCode: z.string().trim().min(1).max(32),
  syllabusVersion: z.string().trim().min(1).max(64),
  effectiveFromYear: z.number().int().min(1995).max(2040),
  effectiveToYear: z.number().int().min(1995).max(2045),
  officialSyllabusUrl: safeExternalUrlSchema.optional(),
  isActive: z.boolean().default(true),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type CatalogueSyllabus = z.infer<typeof catalogueSyllabusSchema>;

export const createCatalogueSyllabusSchema = z
  .object({
    qualificationId: firebaseIdSchema,
    subjectId: firebaseIdSchema,
    board: z.enum(EXAM_BOARDS).default('Cambridge International'),
    qualification: z.enum(QUALIFICATIONS),
    subjectCode: z.string().trim().min(1).max(24),
    syllabusCode: z.string().trim().min(1, 'Syllabus code is required.').max(32),
    syllabusVersion: z.string().trim().min(1, 'Syllabus version is required.').max(64),
    effectiveFromYear: z.coerce.number().int().min(1995).max(2040),
    effectiveToYear: z.coerce.number().int().min(1995).max(2045),
    officialSyllabusUrl: z
      .string()
      .trim()
      .max(2000)
      .optional()
      .refine((v) => !v || validateSafeExternalUrl(v).ok, {
        message: 'Syllabus URL must start with https:// or http://.',
      }),
    isActive: z.boolean().default(true),
  })
  .refine((d) => d.effectiveToYear >= d.effectiveFromYear, {
    message: 'Effective end year must be on or after the start year.',
    path: ['effectiveToYear'],
  });
export type CreateCatalogueSyllabusInput = z.infer<typeof createCatalogueSyllabusSchema>;

export const examSessionSchema = z.object({
  id: firebaseIdSchema,
  board: z.enum(EXAM_BOARDS),
  qualificationId: firebaseIdSchema,
  qualification: z.enum(QUALIFICATIONS),
  year: z.number().int().min(1995).max(2040),
  session: z.enum(EXAM_SESSIONS),
  sessionCode: z.string().trim().min(1).max(16),
  label: z.string().trim().min(1).max(48),
  isActive: z.boolean().default(true),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type ExamSessionRecord = z.infer<typeof examSessionSchema>;

export const createExamSessionSchema = z.object({
  board: z.enum(EXAM_BOARDS).default('Cambridge International'),
  qualificationId: firebaseIdSchema,
  qualification: z.enum(QUALIFICATIONS),
  year: z.coerce.number().int().min(1995).max(2040),
  session: z.enum(EXAM_SESSIONS),
  isActive: z.boolean().default(true),
});
export type CreateExamSessionInput = z.infer<typeof createExamSessionSchema>;

export const paperComponentSchema = z.object({
  id: firebaseIdSchema,
  qualificationId: firebaseIdSchema,
  subjectId: firebaseIdSchema,
  syllabusId: firebaseIdSchema.optional(),
  subjectCode: z.string().trim().min(1).max(24),
  paperNumber: z.string().trim().min(1).max(16),
  variant: z.string().trim().min(1).max(16),
  componentCode: z.string().trim().min(1).max(24),
  title: z.string().trim().min(1).max(160),
  assessmentType: z.string().trim().min(1).max(64),
  durationMinutes: z.number().int().min(1).max(600).optional(),
  totalMarks: z.number().int().min(1).max(500).optional(),
  isActive: z.boolean().default(true),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type PaperComponent = z.infer<typeof paperComponentSchema>;

export const createPaperComponentSchema = z.object({
  qualificationId: firebaseIdSchema,
  subjectId: firebaseIdSchema,
  syllabusId: firebaseIdSchema.optional(),
  subjectCode: z.string().trim().min(1).max(24),
  paperNumber: z.string().trim().min(1, 'Paper number is required.').max(16),
  variant: z.string().trim().min(1, 'Variant is required (use 0 if none).').max(16),
  componentCode: z.string().trim().min(1, 'Component code is required.').max(24),
  title: z.string().trim().min(1, 'Component title is required.').max(160),
  assessmentType: z.string().trim().min(1).max(64),
  durationMinutes: z.coerce.number().int().min(1).max(600).optional(),
  totalMarks: z.coerce.number().int().min(1).max(500).optional(),
  isActive: z.boolean().default(true),
});
export type CreatePaperComponentInput = z.infer<typeof createPaperComponentSchema>;

export const resourceSourceSchema = z.object({
  id: firebaseIdSchema,
  name: z.string().trim().min(1).max(120),
  providerType: z.enum(REPOSITORY_PROVIDER_TYPES),
  adapterKey: z.enum(SOURCE_ADAPTER_KEYS),
  baseUrl: safeExternalUrlSchema,
  attributionText: z.string().trim().min(1).max(240),
  termsSummary: z.string().trim().min(1).max(400),
  supportsInlineEmbed: z.boolean(),
  hasPublicApi: z.boolean(),
  redistributionPermitted: z.boolean(),
  availabilityStatus: z.enum(SOURCE_AVAILABILITY_STATUSES),
  isActive: z.boolean().default(true),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type ResourceSource = z.infer<typeof resourceSourceSchema>;

export const createResourceSourceSchema = z.object({
  name: z.string().trim().min(1, 'Source name is required.').max(120),
  providerType: z.enum(REPOSITORY_PROVIDER_TYPES),
  adapterKey: z.enum(SOURCE_ADAPTER_KEYS),
  baseUrl: safeExternalUrlSchema,
  attributionText: z.string().trim().min(1, 'Attribution note is required.').max(240),
  termsSummary: z.string().trim().min(1, 'Terms summary is required.').max(400),
  supportsInlineEmbed: z.boolean().default(false),
  hasPublicApi: z.boolean().default(false),
  redistributionPermitted: z.boolean().default(false),
  availabilityStatus: z.enum(SOURCE_AVAILABILITY_STATUSES).default('operational'),
  isActive: z.boolean().default(true),
});
export type CreateResourceSourceInput = z.infer<typeof createResourceSourceSchema>;

export const repositoryResourceSchema = z.object({
  id: firebaseIdSchema,
  board: z.enum(EXAM_BOARDS),
  qualificationId: firebaseIdSchema,
  qualification: z.enum(QUALIFICATIONS),
  subjectId: firebaseIdSchema,
  subjectCode: z.string().trim().min(1).max(24),
  subjectName: z.string().trim().min(1).max(120),
  syllabusId: firebaseIdSchema.optional(),
  syllabusCode: z.string().trim().min(1).max(32),
  sessionId: firebaseIdSchema,
  examYear: z.number().int().min(1995).max(2040),
  examSession: z.enum(EXAM_SESSIONS),
  componentId: firebaseIdSchema.optional(),
  paperNumber: z.string().trim().min(1).max(16),
  paperVariant: z.string().trim().min(1).max(16),
  componentCode: z.string().trim().min(1).max(24),
  resourceType: z.enum(REPOSITORY_RESOURCE_TYPES),
  documentTitle: z.string().trim().min(1).max(220),
  sourceId: firebaseIdSchema,
  sourceName: z.string().trim().min(1).max(120),
  providerType: z.enum(REPOSITORY_PROVIDER_TYPES),
  sourceUrl: safeExternalUrlSchema.optional(),
  allowEmbed: z.boolean(),
  accessPermission: z.enum(REPOSITORY_ACCESS_PERMISSIONS),
  isPublicCatalog: z.boolean(),
  availabilityStatus: z.enum(REPOSITORY_AVAILABILITY_STATUSES),
  fileFormat: z.enum(REPOSITORY_FILE_FORMATS),
  dedupeKey: z.string().trim().min(1).max(128).regex(REPOSITORY_CODE_REGEX),
  pairedPaperGroupKey: z.string().trim().min(1).max(128).regex(REPOSITORY_CODE_REGEX),
  searchTokens: z.array(z.string().trim().min(1).max(64)).min(1).max(20),
  notes: z.string().trim().max(500).optional(),
  createdByUid: firebaseIdSchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type RepositoryResource = z.infer<typeof repositoryResourceSchema>;

export const createRepositoryResourceSchema = z
  .object({
    board: z.enum(EXAM_BOARDS).default('Cambridge International'),
    qualificationId: firebaseIdSchema,
    qualification: z.enum(QUALIFICATIONS),
    subjectId: firebaseIdSchema,
    syllabusId: firebaseIdSchema.optional(),
    sessionId: firebaseIdSchema,
    componentId: firebaseIdSchema.optional(),
    paperNumber: z.string().trim().min(1, 'Paper number is required.').max(16),
    paperVariant: z.string().trim().min(1, 'Paper variant is required.').max(16),
    componentCode: z.string().trim().min(1, 'Component code is required.').max(24),
    resourceType: z.enum(REPOSITORY_RESOURCE_TYPES),
    documentTitle: z.string().trim().min(1, 'Document title is required.').max(220),
    sourceId: firebaseIdSchema,
    sourceUrl: z.string().trim().max(2000).optional(),
    allowEmbed: z.boolean().default(false),
    accessPermission: z.enum(REPOSITORY_ACCESS_PERMISSIONS).default('external_redirect'),
    availabilityStatus: z.enum(REPOSITORY_AVAILABILITY_STATUSES).default('external_only'),
    fileFormat: z.enum(REPOSITORY_FILE_FORMATS).default('pdf'),
    notes: z.string().trim().max(500).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.availabilityStatus !== 'metadata_only' && data.availabilityStatus !== 'unavailable') {
      const check = validateSafeExternalUrl(data.sourceUrl ?? '');
      if (!check.ok) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['sourceUrl'],
          message: check.error ?? 'A valid https:// or http:// source URL is required.',
        });
      }
    } else if (data.sourceUrl?.trim()) {
      const check = validateSafeExternalUrl(data.sourceUrl);
      if (!check.ok) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['sourceUrl'],
          message: check.error ?? 'Invalid source URL.',
        });
      }
    }
    if (data.accessPermission === 'authorised_embed' && data.fileFormat !== 'pdf') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['fileFormat'],
        message: 'Authorised in-app PDF viewer requires PDF file format.',
      });
    }
  });
export type CreateRepositoryResourceInput = z.infer<typeof createRepositoryResourceSchema>;

export function buildQualificationDocId(board: ExamBoard, qualification: Qualification): string {
  return `qual_${toSegment(board, 16)}_${toSegment(qualification, 16)}`.slice(0, 128);
}

export function buildCatalogueSubjectDocId(qualificationId: string, subjectCode: string): string {
  return `csub_${toSegment(qualificationId, 40)}_${toSegment(subjectCode, 24)}`.slice(0, 128);
}

export function buildCatalogueSyllabusDocId(
  subjectId: string,
  syllabusCode: string,
  syllabusVersion: string,
): string {
  return `csyl_${toSegment(subjectId, 48)}_${toSegment(syllabusCode, 20)}_${toSegment(syllabusVersion, 24)}`.slice(
    0,
    128,
  );
}

export function buildExamSessionDocId(
  qualificationId: string,
  year: number,
  session: ExamSession,
): string {
  const code = EXAM_SESSION_CODES[session];
  return `ses_${toSegment(qualificationId, 40)}_${year}_${code}${String(year).slice(-2)}`.slice(
    0,
    128,
  );
}

export function buildExamSessionCode(year: number, session: ExamSession): string {
  return `${EXAM_SESSION_CODES[session]}${String(year).slice(-2)}`;
}

export function buildPaperComponentDocId(
  subjectId: string,
  paperNumber: string,
  variant: string,
): string {
  return `cmp_${toSegment(subjectId, 48)}_${toSegment(paperNumber, 12)}_${toSegment(variant, 12)}`.slice(
    0,
    128,
  );
}

export function buildResourceSourceDocId(adapterKey: SourceAdapterKey, slug: string): string {
  return `src_${toSegment(adapterKey, 24)}_${toSegment(slug, 48)}`.slice(0, 128);
}

export function buildPairedPaperGroupKey(parts: {
  qualification: Qualification;
  subjectCode: string;
  examYear: number;
  examSession: ExamSession;
  paperNumber: string;
  paperVariant: string;
}): string {
  const sessionCode = buildExamSessionCode(parts.examYear, parts.examSession);
  return [
    toSegment(parts.qualification, 12),
    toSegment(parts.subjectCode, 16),
    String(parts.examYear),
    sessionCode,
    toSegment(parts.paperNumber, 8),
    toSegment(parts.paperVariant, 8),
  ]
    .join('_')
    .slice(0, 128);
}

export function buildRepositoryDedupeKey(parts: {
  qualification: Qualification;
  subjectCode: string;
  examYear: number;
  examSession: ExamSession;
  paperNumber: string;
  paperVariant: string;
  resourceType: RepositoryResourceType;
}): string {
  const groupKey = buildPairedPaperGroupKey(parts);
  return `${groupKey}_${toSegment(parts.resourceType, 20)}`.slice(0, 128);
}

export function buildRepositoryResourceDocId(dedupeKey: string): string {
  return `repo_${toSegment(dedupeKey, 120)}`.slice(0, 128);
}

export function buildRepositorySearchTokens(fields: {
  subjectCode: string;
  subjectName: string;
  syllabusCode: string;
  examYear: number;
  examSession: ExamSession;
  paperNumber: string;
  componentCode: string;
  resourceType: RepositoryResourceType;
  documentTitle: string;
}): string[] {
  const tokenSet = new Set<string>();
  const addToken = (raw: string) => {
    const clean = raw
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9./-]+/g, '');
    if (clean.length >= 1 && clean.length <= 64) {
      tokenSet.add(clean);
    }
  };

  addToken(fields.subjectCode);
  addToken(fields.syllabusCode);
  addToken(String(fields.examYear));
  addToken(fields.examSession);
  addToken(buildExamSessionCode(fields.examYear, fields.examSession));
  addToken(fields.paperNumber);
  addToken(fields.componentCode);
  addToken(fields.resourceType);

  for (const word of fields.subjectName.split(/[\s,/()-]+/)) {
    if (word.length >= 2) addToken(word);
  }
  for (const word of fields.documentTitle.split(/[\s,/()-]+/)) {
    if (word.length >= 2) addToken(word);
  }

  return Array.from(tokenSet).slice(0, 20);
}

export function validateDomainForProvider(
  providerType: RepositoryProviderType,
  url: string,
): { ok: boolean; hostname?: string; error?: string } {
  const baseCheck = validateSafeExternalUrl(url);
  if (!baseCheck.ok || !baseCheck.hostname) {
    return baseCheck;
  }

  if (providerType === 'official_cambridge') {
    const host = baseCheck.hostname;
    const isCambridge =
      host === 'cambridgeinternational.org' || host.endsWith('.cambridgeinternational.org');
    if (!isCambridge) {
      return {
        ok: false,
        error:
          'Resources labelled Official Cambridge Reference must use a verified cambridgeinternational.org domain.',
      };
    }
  }

  return baseCheck;
}

export function assertValidRepositoryRelations(params: {
  input: CreateRepositoryResourceInput;
  qualification: CatalogueQualification | undefined;
  subject: CatalogueSubject | undefined;
  syllabus: CatalogueSyllabus | undefined;
  session: ExamSessionRecord | undefined;
  component: PaperComponent | undefined;
  source: ResourceSource | undefined;
  existingDedupeKeys: Set<string>;
}): { dedupeKey: string; pairedPaperGroupKey: string } {
  const {
    input,
    qualification,
    subject,
    syllabus,
    session,
    component,
    source,
    existingDedupeKeys,
  } = params;

  if (!qualification) {
    throw new Error('Selected qualification was not found in the central catalogue.');
  }
  if (!subject || subject.qualificationId !== qualification.id) {
    throw new Error('Selected subject does not belong to the chosen Cambridge qualification.');
  }
  if (
    syllabus &&
    (syllabus.subjectId !== subject.id || syllabus.qualificationId !== qualification.id)
  ) {
    throw new Error('Selected syllabus version does not belong to the chosen subject.');
  }
  if (!session || session.qualificationId !== qualification.id) {
    throw new Error('Selected examination session does not match the chosen qualification.');
  }
  if (component && component.subjectId !== subject.id) {
    throw new Error('Selected paper component does not belong to the chosen subject.');
  }
  if (!source || !source.isActive) {
    throw new Error('Selected resource source is missing or inactive.');
  }

  if (input.sourceUrl?.trim()) {
    const domainCheck = validateDomainForProvider(source.providerType, input.sourceUrl);
    if (!domainCheck.ok) {
      throw new Error(domainCheck.error ?? 'Source URL failed provider validation.');
    }
  }

  if (input.allowEmbed && !source.supportsInlineEmbed) {
    throw new Error(`Source "${source.name}" does not permit inline embedding inside PaperPilot.`);
  }

  const pairedPaperGroupKey = buildPairedPaperGroupKey({
    qualification: subject.qualification,
    subjectCode: subject.subjectCode,
    examYear: session.year,
    examSession: session.session,
    paperNumber: input.paperNumber,
    paperVariant: input.paperVariant,
  });

  const dedupeKey = buildRepositoryDedupeKey({
    qualification: subject.qualification,
    subjectCode: subject.subjectCode,
    examYear: session.year,
    examSession: session.session,
    paperNumber: input.paperNumber,
    paperVariant: input.paperVariant,
    resourceType: input.resourceType,
  });

  if (existingDedupeKeys.has(dedupeKey)) {
    throw new Error(
      `Duplicate repository record detected for ${subject.subjectCode} (${session.label}, component ${input.componentCode}, ${input.resourceType}).`,
    );
  }

  return { dedupeKey, pairedPaperGroupKey };
}

// ============================================================================
// Source Adapter Architecture
// ============================================================================

export const manifestEntrySchema = z.object({
  qualification: z.enum(QUALIFICATIONS),
  subjectCode: z.string().trim().min(1).max(24).regex(REPOSITORY_CODE_REGEX),
  syllabusCode: z.string().trim().min(1).max(32).optional(),
  examYear: z.coerce.number().int().min(1995).max(2040),
  examSession: z.enum(EXAM_SESSIONS),
  paperNumber: z.string().trim().min(1).max(16),
  paperVariant: z.string().trim().min(1).max(16).default('1'),
  componentCode: z.string().trim().min(1).max(24),
  resourceType: z.enum(REPOSITORY_RESOURCE_TYPES),
  documentTitle: z.string().trim().min(1).max(220),
  sourceUrl: safeExternalUrlSchema.optional(),
  allowEmbed: z.boolean().default(false),
  accessPermission: z.enum(REPOSITORY_ACCESS_PERMISSIONS).default('external_redirect'),
  availabilityStatus: z.enum(REPOSITORY_AVAILABILITY_STATUSES).default('external_only'),
  fileFormat: z.enum(REPOSITORY_FILE_FORMATS).default('pdf'),
  notes: z.string().trim().max(500).optional(),
});

export const repositoryManifestSchema = z.object({
  adapterKey: z.enum(SOURCE_ADAPTER_KEYS),
  resources: z.array(manifestEntrySchema).min(1).max(40),
});
export type RepositoryManifestPayload = z.infer<typeof repositoryManifestSchema>;

export interface RepositorySourceAdapter {
  key: SourceAdapterKey;
  displayName: string;
  providerType: RepositoryProviderType;
  supportsAutomatedIngestion: boolean;
  ingestionPolicyNote: string;
  allowedDomains: string[];
  validateProviderUrl: (url: string) => { ok: boolean; hostname?: string; error?: string };
  normalizeManifest: (
    rawPayload: unknown,
    context: {
      source: ResourceSource;
      qualifications: CatalogueQualification[];
      subjects: CatalogueSubject[];
      syllabuses: CatalogueSyllabus[];
      sessions: ExamSessionRecord[];
      components: PaperComponent[];
    },
  ) => CreateRepositoryResourceInput[];
}

function normalizeWithContext(
  adapterKey: SourceAdapterKey,
  providerType: RepositoryProviderType,
  rawPayload: unknown,
  context: {
    source: ResourceSource;
    qualifications: CatalogueQualification[];
    subjects: CatalogueSubject[];
    syllabuses: CatalogueSyllabus[];
    sessions: ExamSessionRecord[];
    components: PaperComponent[];
  },
): CreateRepositoryResourceInput[] {
  const parsed = repositoryManifestSchema.parse(rawPayload);
  if (parsed.adapterKey !== adapterKey) {
    throw new Error(
      `Manifest adapterKey "${parsed.adapterKey}" does not match selected adapter "${adapterKey}".`,
    );
  }

  return parsed.resources.map((entry) => {
    const qual = context.qualifications.find((q) => q.qualification === entry.qualification);
    if (!qual) {
      throw new Error(`Qualification "${entry.qualification}" is not active in the catalogue.`);
    }
    const subject = context.subjects.find(
      (s) =>
        s.qualificationId === qual.id &&
        s.subjectCode.trim().toLowerCase() === entry.subjectCode.trim().toLowerCase(),
    );
    if (!subject) {
      throw new Error(
        `Subject "${entry.subjectCode}" (${entry.qualification}) was not found in the central catalogue.`,
      );
    }

    const session = context.sessions.find(
      (ses) =>
        ses.qualificationId === qual.id &&
        ses.year === entry.examYear &&
        ses.session === entry.examSession,
    );
    if (!session) {
      throw new Error(
        `Exam session "${entry.examSession} ${entry.examYear}" (${entry.qualification}) is not registered yet.`,
      );
    }

    const syllabus = entry.syllabusCode
      ? context.syllabuses.find(
          (sy) =>
            sy.subjectId === subject.id &&
            sy.syllabusCode.trim().toLowerCase() === entry.syllabusCode?.trim().toLowerCase(),
        )
      : context.syllabuses.find((sy) => sy.subjectId === subject.id);

    const component = context.components.find(
      (c) =>
        c.subjectId === subject.id &&
        c.componentCode.trim().toLowerCase() === entry.componentCode.trim().toLowerCase(),
    );

    if (entry.sourceUrl) {
      const domainCheck = validateDomainForProvider(providerType, entry.sourceUrl);
      if (!domainCheck.ok) {
        throw new Error(domainCheck.error ?? 'URL does not match adapter policy.');
      }
    }

    const allowEmbed = Boolean(entry.allowEmbed && context.source.supportsInlineEmbed);

    return createRepositoryResourceSchema.parse({
      board: qual.board,
      qualificationId: qual.id,
      qualification: qual.qualification,
      subjectId: subject.id,
      syllabusId: syllabus?.id,
      sessionId: session.id,
      componentId: component?.id,
      paperNumber: entry.paperNumber,
      paperVariant: entry.paperVariant,
      componentCode: entry.componentCode,
      resourceType: entry.resourceType,
      documentTitle: entry.documentTitle,
      sourceId: context.source.id,
      sourceUrl: entry.sourceUrl,
      allowEmbed,
      accessPermission: allowEmbed ? 'authorised_embed' : entry.accessPermission,
      availabilityStatus: entry.availabilityStatus,
      fileFormat: entry.fileFormat,
      notes: entry.notes,
    });
  });
}

export const SOURCE_ADAPTER_REGISTRY: Record<SourceAdapterKey, RepositorySourceAdapter> = {
  cambridge_official: {
    key: 'cambridge_official',
    displayName: 'Official Cambridge International Reference Adapter',
    providerType: 'official_cambridge',
    supportsAutomatedIngestion: false,
    ingestionPolicyNote:
      'Cambridge Assessment International Education does not publish a public past-paper API. Automated scraping or bulk downloading is prohibited; administrators may register verified cambridgeinternational.org links (e.g., official syllabus pages or published specimen links) only.',
    allowedDomains: ['cambridgeinternational.org', 'www.cambridgeinternational.org'],
    validateProviderUrl: (url) => validateDomainForProvider('official_cambridge', url),
    normalizeManifest: (rawPayload, context) =>
      normalizeWithContext('cambridge_official', 'official_cambridge', rawPayload, context),
  },
  authorised_manifest: {
    key: 'authorised_manifest',
    displayName: 'Authorised Educational Provider Manifest Adapter',
    providerType: 'authorised_partner',
    supportsAutomatedIngestion: false,
    ingestionPolicyNote:
      'Accepts structured JSON metadata manifests from explicitly authorised educational providers or institutional repositories. Stores external references and access permissions without copying third-party PDFs.',
    allowedDomains: [],
    validateProviderUrl: (url) => validateDomainForProvider('authorised_partner', url),
    normalizeManifest: (rawPayload, context) =>
      normalizeWithContext('authorised_manifest', 'authorised_partner', rawPayload, context),
  },
  manual_curated: {
    key: 'manual_curated',
    displayName: 'Curated School & Open-Access Reference Adapter',
    providerType: 'curated_reference',
    supportsAutomatedIngestion: false,
    ingestionPolicyNote:
      'Registers individually verified school-licensed or open educational resource links and metadata-only exam sitting records with explicit permission controls.',
    allowedDomains: [],
    validateProviderUrl: (url) => validateDomainForProvider('curated_reference', url),
    normalizeManifest: (rawPayload, context) =>
      normalizeWithContext('manual_curated', 'curated_reference', rawPayload, context),
  },
};

export function getSourceAdapter(key: SourceAdapterKey): RepositorySourceAdapter {
  return SOURCE_ADAPTER_REGISTRY[key];
}

export interface RepositoryFilterParams {
  qualification: Qualification | 'all';
  subjectCode: string;
  searchQuery: string;
  examYear: number | 'all';
  examSession: ExamSession | 'all';
  paperNumber: string;
  paperVariant: string;
  resourceType: RepositoryResourceType | 'all';
  pageSize: number;
}

export const DEFAULT_REPOSITORY_FILTERS: RepositoryFilterParams = {
  qualification: 'IGCSE',
  subjectCode: 'all',
  searchQuery: '',
  examYear: 'all',
  examSession: 'all',
  paperNumber: 'all',
  paperVariant: 'all',
  resourceType: 'all',
  pageSize: 15,
};
