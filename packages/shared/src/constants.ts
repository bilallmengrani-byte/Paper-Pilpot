export const APP_NAME = 'PaperPilot';
export const APP_TAGLINE = 'Prepare smarter. Understand better. Perform confidently.';
export const HERO_HEADLINE = 'Prepare smarter. Not harder.';
export const AI_MARKING_DISCLAIMER =
  'AI-generated feedback is an estimate, not official Cambridge marking.';

export const EXAM_BOARDS = ['Cambridge International'] as const;
export type ExamBoard = (typeof EXAM_BOARDS)[number];

export const QUALIFICATIONS = ['IGCSE', 'O-Level'] as const;
export type Qualification = (typeof QUALIFICATIONS)[number];

export const EXAM_SESSIONS = ['Feb/Mar', 'May/Jun', 'Oct/Nov'] as const;
export type ExamSession = (typeof EXAM_SESSIONS)[number];

export const RESOURCE_TYPES = [
  'question_paper',
  'mark_scheme',
  'examiner_report',
  'syllabus',
  'personal_note',
  'formula_sheet',
] as const;
export type ResourceType = (typeof RESOURCE_TYPES)[number];

export const RESOURCE_SOURCE_TYPES = [
  'authorised_external',
  'user_upload',
  'original_sample',
] as const;
export type ResourceSourceType = (typeof RESOURCE_SOURCE_TYPES)[number];

export const ATTEMPT_STATUSES = ['in_progress', 'paused', 'submitted'] as const;
export type AttemptStatus = (typeof ATTEMPT_STATUSES)[number];

export const MISTAKE_CATEGORIES = [
  'conceptual_misunderstanding',
  'incorrect_terminology',
  'misreading_question',
  'weak_explanation',
  'calculation_error',
  'incomplete_answer',
  'time_management',
  'careless_error',
] as const;
export type MistakeCategory = (typeof MISTAKE_CATEGORIES)[number];

export const MISTAKE_CATEGORY_LABELS: Record<MistakeCategory, string> = {
  conceptual_misunderstanding: 'Conceptual misunderstanding',
  incorrect_terminology: 'Incorrect terminology',
  misreading_question: 'Misreading the question',
  weak_explanation: 'Weak explanation',
  calculation_error: 'Calculation error',
  incomplete_answer: 'Incomplete answer',
  time_management: 'Time management',
  careless_error: 'Careless error',
};

export const MISTAKE_DETECTION_SOURCES = [
  'student_reported',
  'deterministic_check',
  'ai_suggested',
] as const;
export type MistakeDetectionSource = (typeof MISTAKE_DETECTION_SOURCES)[number];

export const MISTAKE_STATUSES = ['open', 'reviewed', 'resolved'] as const;
export type MistakeStatus = (typeof MISTAKE_STATUSES)[number];

export const CONFIDENCE_LEVELS = ['low', 'medium', 'high'] as const;
export type ConfidenceLevel = (typeof CONFIDENCE_LEVELS)[number];

export const GROUP_VISIBILITIES = ['private', 'invite_only'] as const;
export type GroupVisibility = (typeof GROUP_VISIBILITIES)[number];

export const GROUP_ROLES = ['owner', 'moderator', 'member'] as const;
export type GroupRole = (typeof GROUP_ROLES)[number];
