export const APP_NAME = 'PaperPilot';
export const APP_TAGLINE = 'Prepare smarter. Understand better. Perform confidently.';
export const HERO_HEADLINE = 'Prepare smarter. Not harder.';
export const AI_MARKING_DISCLAIMER =
  'AI-generated feedback is an estimate, not official Cambridge marking.';

export const EXAM_BOARDS = ['Cambridge International'] as const;
export type ExamBoard = (typeof EXAM_BOARDS)[number];

export const QUALIFICATIONS = ['IGCSE', 'O-Level', 'AS-Level', 'A-Level'] as const;
export type Qualification = (typeof QUALIFICATIONS)[number];

export const QUALIFICATION_LABELS: Record<Qualification, string> = {
  IGCSE: 'Cambridge IGCSE',
  'O-Level': 'Cambridge O Level',
  'AS-Level': 'Cambridge International AS Level',
  'A-Level': 'Cambridge International A Level',
};

export const EXAM_SESSIONS = ['Feb/Mar', 'May/Jun', 'Oct/Nov'] as const;
export type ExamSession = (typeof EXAM_SESSIONS)[number];

export const EXAM_SESSION_CODES: Record<ExamSession, string> = {
  'Feb/Mar': 'm',
  'May/Jun': 's',
  'Oct/Nov': 'w',
};

export const SUBJECT_GROUPS = [
  'Mathematics',
  'Sciences',
  'Computing & Technology',
  'Business & Economics',
  'Languages',
  'Humanities & Social Sciences',
  'Other',
] as const;
export type SubjectGroup = (typeof SUBJECT_GROUPS)[number];

export const REPOSITORY_RESOURCE_TYPES = [
  'question_paper',
  'mark_scheme',
  'examiner_report',
  'grade_threshold',
  'syllabus_guide',
] as const;
export type RepositoryResourceType = (typeof REPOSITORY_RESOURCE_TYPES)[number];

export const REPOSITORY_RESOURCE_TYPE_LABELS: Record<RepositoryResourceType, string> = {
  question_paper: 'Question Paper',
  mark_scheme: 'Mark Scheme',
  examiner_report: 'Examiner Report',
  grade_threshold: 'Grade Threshold',
  syllabus_guide: 'Syllabus Guide',
};

export const REPOSITORY_PROVIDER_TYPES = [
  'official_cambridge',
  'authorised_partner',
  'open_educational',
  'curated_reference',
] as const;
export type RepositoryProviderType = (typeof REPOSITORY_PROVIDER_TYPES)[number];

export const REPOSITORY_PROVIDER_LABELS: Record<RepositoryProviderType, string> = {
  official_cambridge: 'Official Cambridge Reference',
  authorised_partner: 'Authorised Educational Provider',
  open_educational: 'Open Educational Resource',
  curated_reference: 'Curated Reference',
};

export const REPOSITORY_ACCESS_PERMISSIONS = [
  'public_authenticated',
  'authorised_embed',
  'external_redirect',
  'restricted_private',
] as const;
export type RepositoryAccessPermission = (typeof REPOSITORY_ACCESS_PERMISSIONS)[number];

export const REPOSITORY_ACCESS_LABELS: Record<RepositoryAccessPermission, string> = {
  public_authenticated: 'Authenticated Access',
  authorised_embed: 'Authorised In-App Viewer',
  external_redirect: 'External Provider Only',
  restricted_private: 'Restricted / Admin Only',
};

export const REPOSITORY_AVAILABILITY_STATUSES = [
  'available',
  'external_only',
  'metadata_only',
  'unavailable',
] as const;
export type RepositoryAvailabilityStatus = (typeof REPOSITORY_AVAILABILITY_STATUSES)[number];

export const REPOSITORY_AVAILABILITY_LABELS: Record<RepositoryAvailabilityStatus, string> = {
  available: 'Available',
  external_only: 'External Provider Link',
  metadata_only: 'Metadata Only',
  unavailable: 'Unavailable',
};

export const REPOSITORY_FILE_FORMATS = ['pdf', 'html', 'external_page'] as const;
export type RepositoryFileFormat = (typeof REPOSITORY_FILE_FORMATS)[number];

export const SOURCE_ADAPTER_KEYS = [
  'cambridge_official',
  'authorised_manifest',
  'manual_curated',
] as const;
export type SourceAdapterKey = (typeof SOURCE_ADAPTER_KEYS)[number];

export const SOURCE_AVAILABILITY_STATUSES = ['operational', 'degraded', 'unavailable'] as const;
export type SourceAvailabilityStatus = (typeof SOURCE_AVAILABILITY_STATUSES)[number];

export const METADATA_SOURCE_TYPES = [
  'authorised_manual',
  'student_custom',
  'development_example',
] as const;
export type MetadataSourceType = (typeof METADATA_SOURCE_TYPES)[number];

export const METADATA_SOURCE_LABELS: Record<MetadataSourceType, string> = {
  authorised_manual: 'Authorised metadata',
  student_custom: 'Student configuration',
  development_example: 'Development example',
};

export const ONBOARDING_TOTAL_STEPS = 6;

export const RESOURCE_TYPES = [
  'question_paper',
  'mark_scheme',
  'examiner_report',
  'syllabus',
  'personal_note',
  'formula_sheet',
] as const;
export type ResourceType = (typeof RESOURCE_TYPES)[number];

export const RESOURCE_TYPE_LABELS: Record<ResourceType, string> = {
  question_paper: 'Question Paper',
  mark_scheme: 'Mark Scheme',
  examiner_report: 'Examiner Report',
  syllabus: 'Syllabus Document',
  personal_note: 'Personal Note',
  formula_sheet: 'Formula Sheet',
};

export const RESOURCE_SOURCE_TYPES = [
  'authorised_external',
  'user_upload',
  'original_sample',
] as const;
export type ResourceSourceType = (typeof RESOURCE_SOURCE_TYPES)[number];

export const RESOURCE_SOURCE_LABELS: Record<ResourceSourceType, string> = {
  authorised_external: 'Authorised External Link',
  user_upload: 'Student-Owned File / Note',
  original_sample: 'Original Example',
};

export const RESOURCE_AUTHORISATION_STATUSES = [
  'authorised',
  'student_owned',
  'unverified',
  'unavailable',
] as const;
export type ResourceAuthorisationStatus = (typeof RESOURCE_AUTHORISATION_STATUSES)[number];

export const RESOURCE_AUTHORISATION_LABELS: Record<ResourceAuthorisationStatus, string> = {
  authorised: 'Authorised link',
  student_owned: 'Student-owned',
  unverified: 'Unverified source',
  unavailable: 'Unavailable',
};

export const RESOURCE_AVAILABILITY_STATUSES = [
  'available',
  'unavailable',
  'local_device_only',
] as const;
export type ResourceAvailabilityStatus = (typeof RESOURCE_AVAILABILITY_STATUSES)[number];

export const RESOURCE_AVAILABILITY_LABELS: Record<ResourceAvailabilityStatus, string> = {
  available: 'Available',
  unavailable: 'Unavailable',
  local_device_only: 'Stored on device',
};

export const RESOURCE_STORAGE_KINDS = ['external_link', 'student_file', 'metadata_only'] as const;
export type ResourceStorageKind = (typeof RESOURCE_STORAGE_KINDS)[number];

export const RESOURCE_SORT_OPTIONS = [
  'year_desc',
  'year_asc',
  'recent',
  'title_asc',
  'code_asc',
] as const;
export type ResourceSortOption = (typeof RESOURCE_SORT_OPTIONS)[number];

export const MAX_STUDENT_FILE_BYTES = 25 * 1024 * 1024; // 25 MiB
export const ALLOWED_STUDENT_FILE_MIME_TYPES = ['application/pdf'] as const;

export const ATTEMPT_STATUSES = ['in_progress', 'paused', 'submitted', 'abandoned'] as const;
export type AttemptStatus = (typeof ATTEMPT_STATUSES)[number];

export const ATTEMPT_STATUS_LABELS: Record<AttemptStatus, string> = {
  in_progress: 'In progress',
  paused: 'Paused',
  submitted: 'Submitted',
  abandoned: 'Abandoned',
};

export const ATTEMPT_RESOURCE_SOURCES = ['personal_library', 'cambridge_repository'] as const;
export type AttemptResourceSource = (typeof ATTEMPT_RESOURCE_SOURCES)[number];

export const ATTEMPT_RESOURCE_SOURCE_LABELS: Record<AttemptResourceSource, string> = {
  personal_library: 'Personal Library',
  cambridge_repository: 'Cambridge Repository',
};

export const ANSWER_TYPES = ['text_note', 'structured_response'] as const;
export type AnswerType = (typeof ANSWER_TYPES)[number];

export const SCORE_MARKING_METHODS = ['manual_student'] as const;
export type ScoreMarkingMethod = (typeof SCORE_MARKING_METHODS)[number];

export const STUDENT_SCORE_DISCLAIMER =
  'Student-entered score — recorded manually and not official Cambridge marking.';

export const DEFAULT_PAPER_NOTES_REF = 'Paper Notes';
export const MAX_CUSTOM_QUESTION_REFS = 100;
export const MAX_ANSWER_CONTENT_LENGTH = 20000;
export const MAX_ATTEMPT_DURATION_SECONDS = 36000; // 10 hours
export const MAX_SCORE_TOTAL_MARKS = 500;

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
