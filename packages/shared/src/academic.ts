import { z } from 'zod';
import {
  EXAM_BOARDS,
  EXAM_SESSIONS,
  METADATA_SOURCE_TYPES,
  QUALIFICATIONS,
  type ExamBoard,
  type Qualification,
} from './constants';
import { firebaseIdSchema } from './schemas';

export const SUBJECT_CODE_REGEX = /^[a-zA-Z0-9_-]+$/;
export const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const subjectCodeSchema = z
  .string()
  .trim()
  .min(1, 'Subject code is required.')
  .max(24, 'Subject code must be 24 characters or fewer.')
  .regex(
    SUBJECT_CODE_REGEX,
    'Subject code may only contain letters, numbers, hyphens, and underscores.',
  );

export const isoDateOptionalSchema = z
  .string()
  .trim()
  .refine((val) => val === '' || ISO_DATE_REGEX.test(val), {
    message: 'Use YYYY-MM-DD date format.',
  });

export const subjectSchema = z.object({
  id: firebaseIdSchema,
  userId: firebaseIdSchema,
  board: z.enum(EXAM_BOARDS),
  qualification: z.enum(QUALIFICATIONS),
  subjectCode: subjectCodeSchema,
  subjectName: z
    .string()
    .trim()
    .min(1, 'Subject name is required.')
    .max(100, 'Subject name must be 100 characters or fewer.'),
  sourceType: z.enum(METADATA_SOURCE_TYPES),
  isSampleData: z.boolean().default(false),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type Subject = z.infer<typeof subjectSchema>;

export const createSubjectInputSchema = z.object({
  board: z.enum(EXAM_BOARDS),
  qualification: z.enum(QUALIFICATIONS),
  subjectCode: subjectCodeSchema,
  subjectName: z
    .string()
    .trim()
    .min(1, 'Subject name is required.')
    .max(100, 'Subject name must be 100 characters or fewer.'),
  sourceType: z.enum(METADATA_SOURCE_TYPES).default('student_custom'),
});

export type CreateSubjectInput = z.infer<typeof createSubjectInputSchema>;

export const syllabusSchema = z.object({
  id: firebaseIdSchema,
  userId: firebaseIdSchema,
  subjectId: firebaseIdSchema,
  board: z.enum(EXAM_BOARDS),
  qualification: z.enum(QUALIFICATIONS),
  syllabusCode: z
    .string()
    .trim()
    .min(1, 'Syllabus code is required.')
    .max(32, 'Syllabus code must be 32 characters or fewer.'),
  syllabusVersion: z
    .string()
    .trim()
    .min(1, 'Syllabus version is required.')
    .max(64, 'Syllabus version must be 64 characters or fewer.'),
  effectiveFrom: z.string().trim().max(32).optional(),
  effectiveTo: z.string().trim().max(32).optional(),
  sourceType: z.enum(METADATA_SOURCE_TYPES),
  isSampleData: z.boolean().default(false),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type Syllabus = z.infer<typeof syllabusSchema>;

export const createSyllabusInputSchema = z.object({
  subjectId: firebaseIdSchema,
  board: z.enum(EXAM_BOARDS),
  qualification: z.enum(QUALIFICATIONS),
  syllabusCode: z
    .string()
    .trim()
    .min(1, 'Syllabus code is required.')
    .max(32, 'Syllabus code must be 32 characters or fewer.'),
  syllabusVersion: z
    .string()
    .trim()
    .min(1, 'Syllabus version is required.')
    .max(64, 'Syllabus version must be 64 characters or fewer.'),
  effectiveFrom: z.string().trim().max(32).optional(),
  effectiveTo: z.string().trim().max(32).optional(),
  sourceType: z.enum(METADATA_SOURCE_TYPES).default('authorised_manual'),
});

export type CreateSyllabusInput = z.infer<typeof createSyllabusInputSchema>;

export const topicSchema = z.object({
  id: firebaseIdSchema,
  userId: firebaseIdSchema,
  subjectId: firebaseIdSchema,
  syllabusId: firebaseIdSchema,
  parentTopicId: firebaseIdSchema.nullable(),
  title: z
    .string()
    .trim()
    .min(1, 'Topic title is required.')
    .max(160, 'Topic title must be 160 characters or fewer.'),
  description: z
    .string()
    .trim()
    .max(500, 'Topic description must be 500 characters or fewer.')
    .optional(),
  displayOrder: z.number().int().min(0).max(1000).default(0),
  depth: z.number().int().min(0).max(5).default(0),
  isSampleData: z.boolean().default(false),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type Topic = z.infer<typeof topicSchema>;

export const createTopicInputSchema = z.object({
  subjectId: firebaseIdSchema,
  syllabusId: firebaseIdSchema,
  parentTopicId: firebaseIdSchema.nullable().default(null),
  title: z
    .string()
    .trim()
    .min(1, 'Topic title is required.')
    .max(160, 'Topic title must be 160 characters or fewer.'),
  description: z.string().trim().max(500).optional(),
  displayOrder: z.number().int().min(0).max(1000).default(0),
  isSampleData: z.boolean().default(false),
});

export type CreateTopicInput = z.infer<typeof createTopicInputSchema>;

export const userSubjectSchema = z.object({
  id: firebaseIdSchema,
  userId: firebaseIdSchema,
  board: z.enum(EXAM_BOARDS),
  qualification: z.enum(QUALIFICATIONS),
  subjectId: firebaseIdSchema,
  subjectCode: subjectCodeSchema,
  subjectName: z.string().trim().min(1).max(100),
  syllabusId: firebaseIdSchema.nullable(),
  syllabusCode: z.string().trim().max(32).optional(),
  syllabusVersion: z.string().trim().max(64).optional(),
  examDate: isoDateOptionalSchema.optional(),
  examSession: z.enum(EXAM_SESSIONS).optional(),
  isSampleData: z.boolean().default(false),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type UserSubject = z.infer<typeof userSubjectSchema>;

export const userSubjectSelectionSchema = z.object({
  board: z.enum(EXAM_BOARDS),
  qualification: z.enum(QUALIFICATIONS),
  subjectId: firebaseIdSchema,
  syllabusId: firebaseIdSchema.nullable().default(null),
  examDate: isoDateOptionalSchema.optional(),
  examSession: z.enum(EXAM_SESSIONS).optional(),
});

export type UserSubjectSelection = z.infer<typeof userSubjectSelectionSchema>;

export const onboardingDraftSchema = z.object({
  step: z.number().int().min(1).max(6).default(1),
  board: z.enum(EXAM_BOARDS).default('Cambridge International'),
  qualification: z.enum(QUALIFICATIONS).default('IGCSE'),
  selectedSubjectIds: z.array(firebaseIdSchema).max(30).default([]),
  syllabusBySubjectId: z.record(z.string(), firebaseIdSchema.nullable()).default({}),
  examDatesBySubjectId: z.record(z.string(), isoDateOptionalSchema).default({}),
  examSessionsBySubjectId: z
    .record(z.string(), z.union([z.literal(''), z.enum(EXAM_SESSIONS)]))
    .default({}),
  dailyGoalMinutes: z.coerce.number().int().min(10).max(600).default(45),
  updatedAt: z.string().datetime(),
});

export type OnboardingDraft = z.infer<typeof onboardingDraftSchema>;

export const authorisedTopicImportSchema = z.object({
  key: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .regex(/^[a-zA-Z0-9_-]+$/),
  parentKey: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9_-]+$/)
    .nullable()
    .optional(),
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(500).optional(),
  displayOrder: z.number().int().min(0).max(1000).optional(),
});

export const authorisedSyllabusImportSchema = z.object({
  syllabusCode: z.string().trim().min(1).max(32),
  syllabusVersion: z.string().trim().min(1).max(64),
  effectiveFrom: z.string().trim().max(32).optional(),
  effectiveTo: z.string().trim().max(32).optional(),
  topics: z.array(authorisedTopicImportSchema).max(200).default([]),
});

export const authorisedSubjectImportSchema = z.object({
  board: z.enum(EXAM_BOARDS),
  qualification: z.enum(QUALIFICATIONS),
  subjectCode: subjectCodeSchema,
  subjectName: z.string().trim().min(1).max(100),
  syllabuses: z.array(authorisedSyllabusImportSchema).max(20).default([]),
});

export const authorisedMetadataBundleSchema = z.object({
  sourceLabel: z.enum(['authorised_manual', 'student_custom']).default('authorised_manual'),
  subjects: z.array(authorisedSubjectImportSchema).min(1).max(25),
});

export type AuthorisedMetadataBundle = z.infer<typeof authorisedMetadataBundleSchema>;

export interface TopicTreeNode {
  topic: Topic;
  children: TopicTreeNode[];
}

function toIdSegment(value: string, maxLength = 32): string {
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return (normalized || 'item').slice(0, maxLength);
}

export function buildSubjectDocId(
  userId: string,
  board: ExamBoard,
  qualification: Qualification,
  subjectCode: string,
): string {
  const uidPart = userId.slice(0, 32);
  const id = `sub_${uidPart}_${toIdSegment(board, 16)}_${toIdSegment(qualification, 12)}_${toIdSegment(subjectCode, 24)}`;
  return id.slice(0, 128);
}

export function buildSyllabusDocId(
  userId: string,
  subjectId: string,
  syllabusCode: string,
  syllabusVersion: string,
): string {
  const uidPart = userId.slice(0, 24);
  const subPart = toIdSegment(subjectId, 32);
  const id = `syl_${uidPart}_${subPart}_${toIdSegment(syllabusCode, 20)}_${toIdSegment(syllabusVersion, 24)}`;
  return id.slice(0, 128);
}

export function buildUserSubjectDocId(userId: string, subjectId: string): string {
  const id = `us_${userId.slice(0, 36)}_${subjectId.slice(0, 80)}`;
  return id.slice(0, 128);
}

export function assertNoDuplicateSubject(
  candidate: Pick<Subject, 'board' | 'qualification' | 'subjectCode'>,
  existingSubjects: Subject[],
): void {
  const codeNormalized = candidate.subjectCode.trim().toLowerCase();
  const conflict = existingSubjects.find(
    (item) =>
      item.board === candidate.board &&
      item.qualification === candidate.qualification &&
      item.subjectCode.trim().toLowerCase() === codeNormalized,
  );
  if (conflict) {
    throw new Error(
      `Subject "${candidate.subjectCode}" already exists for ${candidate.board} (${candidate.qualification}).`,
    );
  }
}

export function assertValidSyllabusForSubject(
  candidate: Pick<
    Syllabus,
    'userId' | 'subjectId' | 'board' | 'qualification' | 'syllabusCode' | 'syllabusVersion'
  >,
  subject: Subject | undefined,
  existingSyllabuses: Syllabus[],
  ignoreSyllabusId?: string,
): void {
  if (!subject) {
    throw new Error('Selected subject does not exist.');
  }
  if (subject.userId !== candidate.userId) {
    throw new Error('Cannot attach a syllabus to another student account.');
  }
  if (candidate.board !== subject.board || candidate.qualification !== subject.qualification) {
    throw new Error(
      `Syllabus (${candidate.board} · ${candidate.qualification}) does not match subject "${subject.subjectName}" (${subject.board} · ${subject.qualification}).`,
    );
  }

  const codeNorm = candidate.syllabusCode.trim().toLowerCase();
  const verNorm = candidate.syllabusVersion.trim().toLowerCase();
  const duplicate = existingSyllabuses.find(
    (item) =>
      item.id !== ignoreSyllabusId &&
      item.subjectId === candidate.subjectId &&
      item.syllabusCode.trim().toLowerCase() === codeNorm &&
      item.syllabusVersion.trim().toLowerCase() === verNorm,
  );

  if (duplicate) {
    throw new Error(
      `Syllabus version "${candidate.syllabusCode} (${candidate.syllabusVersion})" already exists for ${subject.subjectName}.`,
    );
  }
}

export function assertValidTopicHierarchy(
  candidate: {
    id?: string;
    userId: string;
    subjectId: string;
    syllabusId: string;
    parentTopicId: string | null;
  },
  subject: Subject | undefined,
  syllabus: Syllabus | undefined,
  existingTopics: Topic[],
): number {
  if (!subject) {
    throw new Error('Topic requires a valid parent subject.');
  }
  if (!syllabus) {
    throw new Error('Topic requires a valid parent syllabus.');
  }
  if (syllabus.userId !== candidate.userId || subject.userId !== candidate.userId) {
    throw new Error('Topic ownership mismatch detected.');
  }
  if (syllabus.subjectId !== subject.id || candidate.subjectId !== subject.id) {
    throw new Error('Selected syllabus does not belong to the selected subject.');
  }

  if (!candidate.parentTopicId) {
    return 0;
  }

  if (candidate.id && candidate.parentTopicId === candidate.id) {
    throw new Error('A topic cannot be its own parent.');
  }

  const topicById = new Map(existingTopics.map((topic) => [topic.id, topic]));
  const parent = topicById.get(candidate.parentTopicId);
  if (!parent) {
    throw new Error('Selected parent topic was not found.');
  }
  if (parent.syllabusId !== candidate.syllabusId || parent.subjectId !== candidate.subjectId) {
    throw new Error('Parent topic must belong to the same syllabus and subject.');
  }

  // Guard against hierarchy cycles and excessive nesting depth
  let depth = 1;
  let cursor: Topic | undefined = parent;
  const visited = new Set<string>(candidate.id ? [candidate.id] : []);

  while (cursor) {
    if (visited.has(cursor.id)) {
      throw new Error('Topic hierarchy cannot contain a circular parent relationship.');
    }
    visited.add(cursor.id);
    if (!cursor.parentTopicId) {
      break;
    }
    depth += 1;
    if (depth > 5) {
      throw new Error('Topic hierarchy supports up to 5 nested levels.');
    }
    cursor = topicById.get(cursor.parentTopicId);
  }

  return depth;
}

export function assertValidUserSubjectCombination(
  selection: UserSubjectSelection,
  subject: Subject | undefined,
  syllabus: Syllabus | null | undefined,
): void {
  if (!subject) {
    throw new Error('Selected subject was not found.');
  }
  if (subject.board !== selection.board || subject.qualification !== selection.qualification) {
    throw new Error(
      `Subject "${subject.subjectName}" belongs to ${subject.board} (${subject.qualification}), not ${selection.board} (${selection.qualification}).`,
    );
  }
  if (selection.syllabusId) {
    if (!syllabus) {
      throw new Error('Selected syllabus version was not found.');
    }
    if (
      syllabus.subjectId !== subject.id ||
      syllabus.board !== selection.board ||
      syllabus.qualification !== selection.qualification
    ) {
      throw new Error(
        `Syllabus "${syllabus.syllabusCode} (${syllabus.syllabusVersion})" does not belong to ${subject.subjectName} (${selection.board} · ${selection.qualification}).`,
      );
    }
  }
}

export function buildTopicTree(topics: Topic[]): TopicTreeNode[] {
  const sorted = [...topics].sort((a, b) => {
    if (a.displayOrder !== b.displayOrder) {
      return a.displayOrder - b.displayOrder;
    }
    return a.title.localeCompare(b.title);
  });

  const nodesById = new Map<string, TopicTreeNode>();
  for (const topic of sorted) {
    nodesById.set(topic.id, { topic, children: [] });
  }

  const roots: TopicTreeNode[] = [];
  for (const topic of sorted) {
    const node = nodesById.get(topic.id);
    if (!node) continue;
    const parentNode = topic.parentTopicId ? nodesById.get(topic.parentTopicId) : undefined;
    if (parentNode && topic.parentTopicId !== topic.id) {
      parentNode.children.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
}

export function computeDaysUntilExam(
  examDateIso: string | undefined,
  referenceDate: Date = new Date(),
): number | null {
  if (!examDateIso || !ISO_DATE_REGEX.test(examDateIso)) {
    return null;
  }
  const parts = examDateIso.split('-').map(Number);
  const year = parts[0];
  const month = parts[1];
  const day = parts[2];
  if (!year || !month || !day) {
    return null;
  }
  const targetUtc = Date.UTC(year, month - 1, day);
  const refUtc = Date.UTC(
    referenceDate.getUTCFullYear(),
    referenceDate.getUTCMonth(),
    referenceDate.getUTCDate(),
  );
  return Math.round((targetUtc - refUtc) / (1000 * 60 * 60 * 24));
}

export interface DevelopmentExampleSubjectSeed {
  subjectCode: string;
  subjectName: string;
  syllabusCode: string;
  syllabusVersion: string;
  topics: {
    key: string;
    parentKey: string | null;
    title: string;
    description: string;
    displayOrder: number;
  }[];
}

/**
 * Clearly labelled development-only example subjects and generic topic skeletons.
 * Intentionally uses EXAMPLE-* identifiers so official Cambridge codes and dates are never fabricated.
 */
export const DEVELOPMENT_EXAMPLE_SEEDS: Record<Qualification, DevelopmentExampleSubjectSeed[]> = {
  IGCSE: [
    {
      subjectCode: 'EXAMPLE-MATH',
      subjectName: 'Mathematics (Development Example)',
      syllabusCode: 'EX-MATH-01',
      syllabusVersion: 'Development Example Outline',
      topics: [
        {
          key: 'num_algebra',
          parentKey: null,
          title: 'Example Unit 1: Number & Algebra',
          description: 'Development placeholder unit illustrating parent/child topic nesting.',
          displayOrder: 1,
        },
        {
          key: 'linear_eq',
          parentKey: 'num_algebra',
          title: 'Example Subtopic 1.1: Linear & Simultaneous Equations',
          description: 'Nested child topic under Number & Algebra.',
          displayOrder: 2,
        },
        {
          key: 'geometry',
          parentKey: null,
          title: 'Example Unit 2: Geometry & Mensuration',
          description: 'Development placeholder unit for spatial practice tracking.',
          displayOrder: 3,
        },
      ],
    },
    {
      subjectCode: 'EXAMPLE-CS',
      subjectName: 'Computer Science (Development Example)',
      syllabusCode: 'EX-CS-01',
      syllabusVersion: 'Development Example Outline',
      topics: [
        {
          key: 'data_rep',
          parentKey: null,
          title: 'Example Unit 1: Data Representation & Logic',
          description: 'Development placeholder unit illustrating binary and boolean logic topics.',
          displayOrder: 1,
        },
        {
          key: 'boolean_logic',
          parentKey: 'data_rep',
          title: 'Example Subtopic 1.1: Truth Tables & Logic Gates',
          description: 'Nested child topic linked to Mistake Intelligence.',
          displayOrder: 2,
        },
        {
          key: 'algorithms',
          parentKey: null,
          title: 'Example Unit 2: Algorithms & Problem Solving',
          description: 'Development placeholder unit for pseudocode and tracing.',
          displayOrder: 3,
        },
      ],
    },
    {
      subjectCode: 'EXAMPLE-PHYS',
      subjectName: 'Physics (Development Example)',
      syllabusCode: 'EX-PHYS-01',
      syllabusVersion: 'Development Example Outline',
      topics: [
        {
          key: 'mechanics',
          parentKey: null,
          title: 'Example Unit 1: Motion, Forces & Energy',
          description: 'Development placeholder unit illustrating mechanics concepts.',
          displayOrder: 1,
        },
        {
          key: 'waves',
          parentKey: 'mechanics',
          title: 'Example Subtopic 1.1: Energy Transfers & Efficiency',
          description: 'Nested child topic for formula and calculation practice.',
          displayOrder: 2,
        },
      ],
    },
  ],
  'O-Level': [
    {
      subjectCode: 'EXAMPLE-OL-MATH',
      subjectName: 'Mathematics O-Level (Development Example)',
      syllabusCode: 'EX-OL-MATH-01',
      syllabusVersion: 'Development Example Outline',
      topics: [
        {
          key: 'ol_algebra',
          parentKey: null,
          title: 'Example Unit 1: Algebraic Manipulation',
          description: 'Development placeholder unit for O-Level practice flows.',
          displayOrder: 1,
        },
        {
          key: 'ol_graphs',
          parentKey: 'ol_algebra',
          title: 'Example Subtopic 1.1: Coordinate Graphs',
          description: 'Nested child topic under Algebraic Manipulation.',
          displayOrder: 2,
        },
      ],
    },
    {
      subjectCode: 'EXAMPLE-OL-CHEM',
      subjectName: 'Chemistry O-Level (Development Example)',
      syllabusCode: 'EX-OL-CHEM-01',
      syllabusVersion: 'Development Example Outline',
      topics: [
        {
          key: 'stoich',
          parentKey: null,
          title: 'Example Unit 1: Atoms & Stoichiometry',
          description: 'Development placeholder unit for quantitative chemistry practice.',
          displayOrder: 1,
        },
        {
          key: 'moles',
          parentKey: 'stoich',
          title: 'Example Subtopic 1.1: Mole Calculations',
          description: 'Nested child topic under Stoichiometry.',
          displayOrder: 2,
        },
      ],
    },
  ],
  'AS-Level': [
    {
      subjectCode: 'EXAMPLE-AS-MATH',
      subjectName: 'Mathematics AS-Level (Development Example)',
      syllabusCode: 'EX-AS-MATH-01',
      syllabusVersion: 'Development Example Outline',
      topics: [
        {
          key: 'as_calculus',
          parentKey: null,
          title: 'Example Unit 1: Differentiation & Integration',
          description: 'Development placeholder unit for AS-Level calculus flows.',
          displayOrder: 1,
        },
      ],
    },
  ],
  'A-Level': [
    {
      subjectCode: 'EXAMPLE-AL-PHYS',
      subjectName: 'Physics A-Level (Development Example)',
      syllabusCode: 'EX-AL-PHYS-01',
      syllabusVersion: 'Development Example Outline',
      topics: [
        {
          key: 'al_fields',
          parentKey: null,
          title: 'Example Unit 1: Gravitational & Electric Fields',
          description: 'Development placeholder unit for A-Level physics flows.',
          displayOrder: 1,
        },
      ],
    },
  ],
};
