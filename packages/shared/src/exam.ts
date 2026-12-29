import { z } from 'zod';
import {
  ANSWER_TYPES,
  ATTEMPT_RESOURCE_SOURCES,
  ATTEMPT_STATUSES,
  DEFAULT_PAPER_NOTES_REF,
  MAX_ANSWER_CONTENT_LENGTH,
  MAX_ATTEMPT_DURATION_SECONDS,
  MAX_CUSTOM_QUESTION_REFS,
  MAX_SCORE_TOTAL_MARKS,
  QUALIFICATIONS,
  RESOURCE_STORAGE_KINDS,
  SCORE_MARKING_METHODS,
  type AttemptStatus,
} from './constants';

const safeIdRegex = /^[a-zA-Z0-9_-]{1,128}$/;

export const attemptStatusSchema = z.enum(ATTEMPT_STATUSES);
export const attemptResourceSourceSchema = z.enum(ATTEMPT_RESOURCE_SOURCES);
export const answerTypeSchema = z.enum(ANSWER_TYPES);
export const scoreMarkingMethodSchema = z.enum(SCORE_MARKING_METHODS);

export const TERMINAL_ATTEMPT_STATUSES: readonly AttemptStatus[] = ['submitted', 'abandoned'];
export const ACTIVE_ATTEMPT_STATUSES: readonly AttemptStatus[] = ['in_progress', 'paused'];

/**
 * Explicit finite-state transition table for Exam Simulator attempts.
 * Terminal states (`submitted`, `abandoned`) allow zero outgoing transitions.
 */
export const ALLOWED_ATTEMPT_TRANSITIONS: Record<AttemptStatus, readonly AttemptStatus[]> = {
  in_progress: ['in_progress', 'paused', 'submitted', 'abandoned'],
  paused: ['in_progress', 'paused', 'submitted', 'abandoned'],
  submitted: [],
  abandoned: [],
};

export function isTerminalAttemptStatus(status: AttemptStatus): boolean {
  return TERMINAL_ATTEMPT_STATUSES.includes(status);
}

export function isActiveAttemptStatus(status: AttemptStatus): boolean {
  return ACTIVE_ATTEMPT_STATUSES.includes(status);
}

export function canTransitionAttemptStatus(from: AttemptStatus, to: AttemptStatus): boolean {
  return ALLOWED_ATTEMPT_TRANSITIONS[from].includes(to);
}

export function assertValidAttemptTransition(from: AttemptStatus, to: AttemptStatus): void {
  if (!canTransitionAttemptStatus(from, to)) {
    throw new Error(
      isTerminalAttemptStatus(from)
        ? `This attempt is already ${from} and can no longer be modified.`
        : `Cannot change attempt status from ${from} to ${to}.`,
    );
  }
}

export function normaliseQuestionReference(raw: string): string {
  const collapsed = raw.trim().replace(/\s+/g, ' ');
  return collapsed.slice(0, 64);
}

export function slugifyQuestionRef(questionReference: string): string {
  const slug = questionReference
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return slug || 'paper_notes';
}

/**
 * Simple deterministic FNV-1a 32-bit hash for collision-safe Firestore doc IDs.
 */
function shortHash(value: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

export function buildAttemptDocId(userId: string, randomSuffix?: string): string {
  const userPart = userId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'u';
  const timePart = Date.now().toString(36);
  const rand = (
    randomSuffix ??
    (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 14))
  )
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, 12);
  return `att_${userPart}_${timePart}_${rand}`.slice(0, 128);
}

export function buildAnswerDocId(attemptId: string, questionReference: string): string {
  const normalised = normaliseQuestionReference(questionReference);
  const slug = slugifyQuestionRef(normalised);
  const digest = shortHash(normalised.toLowerCase());
  const prefix = attemptId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return `ans_${prefix}_${slug}_${digest}`.slice(0, 128);
}

export function buildScoreDocId(attemptId: string): string {
  const prefix = attemptId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
  return `scr_${prefix}`.slice(0, 128);
}

export const createAttemptInputSchema = z.object({
  paperId: z.string().regex(safeIdRegex, 'Select a valid resource before starting an attempt.'),
  paperTitle: z
    .string()
    .trim()
    .min(1, 'Enter a title for this attempt.')
    .max(200, 'Attempt title must be 200 characters or fewer.'),
  resourceSource: attemptResourceSourceSchema,
  storageKind: z.enum(RESOURCE_STORAGE_KINDS),
  subjectCode: z
    .string()
    .trim()
    .min(1, 'Subject code is required.')
    .max(24, 'Subject code must be 24 characters or fewer.'),
  subjectName: z.string().trim().max(120).optional(),
  qualification: z.enum(QUALIFICATIONS).optional(),
  paperCode: z.string().trim().max(32).optional(),
  instructionsNote: z
    .string()
    .trim()
    .max(500, 'Instructions note must be 500 characters or fewer.')
    .optional(),
  targetDurationMinutes: z
    .number()
    .int('Duration must be a whole number of minutes.')
    .min(1, 'Target duration must be at least 1 minute.')
    .max(600, 'Target duration cannot exceed 600 minutes.')
    .optional(),
});
export type CreateAttemptInput = z.infer<typeof createAttemptInputSchema>;

export const saveAnswerInputSchema = z.object({
  questionReference: z
    .string()
    .trim()
    .min(1, 'Enter a question or section label.')
    .max(64, 'Label must be 64 characters or fewer.'),
  displayOrder: z.number().int().min(0).max(MAX_CUSTOM_QUESTION_REFS),
  answerType: answerTypeSchema.default('text_note'),
  content: z
    .string()
    .max(
      MAX_ANSWER_CONTENT_LENGTH,
      `Answer notes cannot exceed ${MAX_ANSWER_CONTENT_LENGTH.toLocaleString()} characters.`,
    ),
  flaggedForReview: z.boolean(),
});
export type SaveAnswerInput = z.infer<typeof saveAnswerInputSchema>;

export const recordScoreInputSchema = z
  .object({
    awardedMarks: z
      .number({ message: 'Enter marks awarded as a number.' })
      .min(0, 'Marks awarded cannot be negative.')
      .max(MAX_SCORE_TOTAL_MARKS, `Marks awarded cannot exceed ${MAX_SCORE_TOTAL_MARKS}.`),
    totalMarks: z
      .number({ message: 'Enter total marks as a number.' })
      .min(1, 'Total marks must be at least 1.')
      .max(MAX_SCORE_TOTAL_MARKS, `Total marks cannot exceed ${MAX_SCORE_TOTAL_MARKS}.`),
    gradeNote: z.string().trim().max(32, 'Grade note must be 32 characters or fewer.').optional(),
    notes: z
      .string()
      .trim()
      .max(1000, 'Scoring notes must be 1,000 characters or fewer.')
      .optional(),
    markingMethod: scoreMarkingMethodSchema.default('manual_student'),
    isStudentEntered: z.literal(true).default(true),
  })
  .refine((val) => val.awardedMarks <= val.totalMarks, {
    message: 'Marks awarded cannot exceed total marks.',
    path: ['awardedMarks'],
  });
export type RecordScoreInput = z.infer<typeof recordScoreInputSchema>;

export interface AnswerDraft {
  id: string;
  questionReference: string;
  displayOrder: number;
  answerType: 'text_note' | 'structured_response';
  content: string;
  flaggedForReview: boolean;
  localUpdatedAt: string;
  dirty: boolean;
}

export interface ExamDraftSnapshot {
  attemptId: string;
  userId: string;
  elapsedSeconds: number;
  activeAnswerId: string;
  answers: AnswerDraft[];
  pendingSync: boolean;
  lastSavedLocalAt: string;
  lastSyncedRemoteAt?: string;
}

export function buildDefaultPaperNotesDraft(attemptId: string): AnswerDraft {
  return {
    id: buildAnswerDocId(attemptId, DEFAULT_PAPER_NOTES_REF),
    questionReference: DEFAULT_PAPER_NOTES_REF,
    displayOrder: 0,
    answerType: 'text_note',
    content: '',
    flaggedForReview: false,
    localUpdatedAt: new Date().toISOString(),
    dirty: false,
  };
}

export function computeAnswerStats(answers: readonly AnswerDraft[]): {
  questionCount: number;
  answeredCount: number;
  flaggedCount: number;
} {
  let answeredCount = 0;
  let flaggedCount = 0;
  for (const answer of answers) {
    if (answer.content.trim().length > 0) {
      answeredCount += 1;
    }
    if (answer.flaggedForReview) {
      flaggedCount += 1;
    }
  }
  return {
    questionCount: answers.length,
    answeredCount,
    flaggedCount,
  };
}

export function clampElapsedSeconds(seconds: number): number {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return 0;
  }
  return Math.min(Math.floor(seconds), MAX_ATTEMPT_DURATION_SECONDS);
}

export function computeRemainingSeconds(
  targetDurationSeconds: number | undefined,
  elapsedSeconds: number,
): number | null {
  if (typeof targetDurationSeconds !== 'number' || targetDurationSeconds <= 0) {
    return null;
  }
  return Math.max(0, Math.floor(targetDurationSeconds) - clampElapsedSeconds(elapsedSeconds));
}

export function formatDurationClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hours > 0) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
}

export function computeScorePercentage(awardedMarks: number, totalMarks: number): number {
  if (!Number.isFinite(awardedMarks) || !Number.isFinite(totalMarks) || totalMarks <= 0) {
    return 0;
  }
  const boundedAwarded = Math.min(Math.max(0, awardedMarks), totalMarks);
  return Math.round((boundedAwarded / totalMarks) * 1000) / 10;
}

/**
 * Merges remote saved answers with a local unsynced draft snapshot without
 * silently discarding local edits that happened before a network drop.
 */
export function mergeRemoteAndLocalAnswers(
  remoteAnswers: readonly AnswerDraft[],
  localSnapshot: ExamDraftSnapshot | null,
): AnswerDraft[] {
  if (!localSnapshot) {
    return [...remoteAnswers].sort((a, b) => a.displayOrder - b.displayOrder);
  }

  const byId = new Map<string, AnswerDraft>();
  for (const remote of remoteAnswers) {
    byId.set(remote.id, { ...remote, dirty: false });
  }

  for (const local of localSnapshot.answers) {
    const existing = byId.get(local.id);
    if (!existing) {
      // Keep locally added question reference if not yet synced
      if (local.dirty || localSnapshot.pendingSync) {
        byId.set(local.id, local);
      }
      continue;
    }
    if (local.dirty || local.localUpdatedAt > existing.localUpdatedAt) {
      byId.set(local.id, {
        ...local,
        dirty:
          local.dirty ||
          local.content !== existing.content ||
          local.flaggedForReview !== existing.flaggedForReview,
      });
    }
  }

  return Array.from(byId.values()).sort((a, b) => a.displayOrder - b.displayOrder);
}
