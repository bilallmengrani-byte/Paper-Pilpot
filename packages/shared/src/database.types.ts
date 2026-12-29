import type {
  AnswerType,
  AttemptResourceSource,
  AttemptStatus,
  ConfidenceLevel,
  ExamBoard,
  ExamSession,
  GroupRole,
  GroupVisibility,
  MetadataSourceType,
  MistakeCategory,
  MistakeDetectionSource,
  MistakeStatus,
  Qualification,
  RepositoryAccessPermission,
  RepositoryAvailabilityStatus,
  RepositoryFileFormat,
  RepositoryProviderType,
  RepositoryResourceType,
  ResourceAuthorisationStatus,
  ResourceAvailabilityStatus,
  ResourceSourceType,
  ResourceStorageKind,
  ResourceType,
  ScoreMarkingMethod,
  SourceAdapterKey,
  SourceAvailabilityStatus,
  SubjectGroup,
} from './constants';

/**
 * TypeScript document models synchronized with firebase-blueprint.json.
 * Timestamps may be represented as ISO strings in client DTOs or Firestore Timestamp values at runtime.
 */
export interface ProfileDocument {
  userId: string;
  displayName: string;
  board: ExamBoard;
  qualification: Qualification;
  timezone: string;
  dailyGoalMinutes: number;
  onboardingCompleted?: boolean;
  onboardingStep?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProfileUpdateInput {
  displayName: string;
  board: ExamBoard;
  qualification: Qualification;
  timezone: string;
  dailyGoalMinutes: number;
  onboardingCompleted?: boolean;
  onboardingStep?: number;
}

export interface SubjectDocument {
  userId: string;
  board: ExamBoard;
  qualification: Qualification;
  subjectCode: string;
  subjectName: string;
  sourceType: MetadataSourceType;
  isSampleData: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SyllabusDocument {
  userId: string;
  subjectId: string;
  board: ExamBoard;
  qualification: Qualification;
  syllabusCode: string;
  syllabusVersion: string;
  effectiveFrom?: string;
  effectiveTo?: string;
  sourceType: MetadataSourceType;
  isSampleData: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TopicDocument {
  userId: string;
  subjectId: string;
  syllabusId: string;
  parentTopicId?: string;
  title: string;
  description?: string;
  displayOrder: number;
  depth: number;
  isSampleData: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserSubjectDocument {
  userId: string;
  board: ExamBoard;
  qualification: Qualification;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  syllabusId?: string;
  syllabusCode?: string;
  syllabusVersion?: string;
  examDate?: string;
  examSession?: ExamSession;
  isSampleData: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AttemptDocument {
  userId: string;
  paperId: string;
  paperTitle?: string;
  resourceSource: AttemptResourceSource;
  storageKind: ResourceStorageKind;
  subjectCode: string;
  subjectName?: string;
  qualification?: Qualification;
  paperCode?: string;
  instructionsNote?: string;
  targetDurationSeconds?: number;
  elapsedSeconds: number;
  status: AttemptStatus;
  questionCount: number;
  answeredCount: number;
  flaggedCount: number;
  totalMarks?: number;
  score?: number;
  scoreIsStudentEntered?: boolean;
  startedAt: string;
  lastActiveAt: string;
  pausedAt?: string;
  submittedAt?: string;
  abandonedAt?: string;
  updatedAt: string;
}

export interface AnswerDocument {
  userId: string;
  attemptId: string;
  questionReference: string;
  displayOrder: number;
  answerType: AnswerType;
  content: string;
  flaggedForReview: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ScoreDocument {
  userId: string;
  attemptId: string;
  awardedMarks: number;
  totalMarks: number;
  percentage: number;
  markingMethod: ScoreMarkingMethod;
  isStudentEntered: true;
  gradeNote?: string;
  notes?: string;
  recordedAt: string;
  updatedAt: string;
}

export interface MistakeDocument {
  userId: string;
  attemptId?: string;
  topicId: string;
  topicTitle: string;
  subjectCode: string;
  category: MistakeCategory;
  description: string;
  detectionSource: MistakeDetectionSource;
  confidence: ConfidenceLevel;
  status: MistakeStatus;
  createdAt: string;
  resolvedAt?: string;
}

export interface FlashcardDocument {
  userId: string;
  topicId?: string;
  frontContent: string;
  backContent: string;
  sourceMistakeId?: string;
  intervalDays?: number;
  easeFactor?: number;
  repetitionCount?: number;
  nextReviewAt?: string;
  createdAt: string;
}

export interface RevisionSessionDocument {
  userId: string;
  topicTitle: string;
  subjectCode: string;
  durationMinutes: number;
  status: 'planned' | 'completed' | 'rescheduled';
  scheduledAt: string;
  completedAt?: string;
}

export interface GroupDocument {
  name: string;
  description?: string;
  createdBy: string;
  visibility: GroupVisibility;
  inviteCode?: string;
  createdAt: string;
}

export interface GroupMemberDocument {
  groupId: string;
  userId: string;
  role: GroupRole;
  joinedAt: string;
}

export interface ResourceDocument {
  userId: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  syllabusId?: string;
  syllabusCode?: string;
  resourceType: ResourceType;
  title: string;
  paperCode?: string;
  description?: string;
  year?: number;
  session?: ExamSession;
  variant?: string;
  component?: string;
  storageKind: ResourceStorageKind;
  externalUrl?: string;
  fileName?: string;
  mimeType?: string;
  fileSizeBytes?: number;
  sourceType: ResourceSourceType;
  authorisationStatus: ResourceAuthorisationStatus;
  availabilityStatus: ResourceAvailabilityStatus;
  isSampleData: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ResourceBookmarkDocument {
  userId: string;
  resourceId: string;
  createdAt: string;
}

export interface ResourceCollectionDocument {
  userId: string;
  name: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ResourceCollectionItemDocument {
  userId: string;
  collectionId: string;
  resourceId: string;
  createdAt: string;
}

export interface ResourceActivityDocument {
  userId: string;
  resourceId: string;
  lastAccessedAt: string;
  accessCount: number;
}

export interface AdminDocument {
  userId: string;
  label: string;
  grantedBy: string;
  createdAt: string;
}

export interface CatalogueQualificationDocument {
  board: ExamBoard;
  qualification: Qualification;
  name: string;
  description: string;
  displayOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CatalogueSubjectDocument {
  qualificationId: string;
  board: ExamBoard;
  qualification: Qualification;
  subjectCode: string;
  subjectName: string;
  subjectGroup: SubjectGroup;
  officialInfoUrl?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CatalogueSyllabusDocument {
  qualificationId: string;
  subjectId: string;
  board: ExamBoard;
  qualification: Qualification;
  subjectCode: string;
  syllabusCode: string;
  syllabusVersion: string;
  effectiveFromYear: number;
  effectiveToYear: number;
  officialSyllabusUrl?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ExamSessionDocument {
  board: ExamBoard;
  qualificationId: string;
  qualification: Qualification;
  year: number;
  session: ExamSession;
  sessionCode: string;
  label: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PaperComponentDocument {
  qualificationId: string;
  subjectId: string;
  syllabusId?: string;
  subjectCode: string;
  paperNumber: string;
  variant: string;
  componentCode: string;
  title: string;
  assessmentType: string;
  durationMinutes?: number;
  totalMarks?: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ResourceSourceDocument {
  name: string;
  providerType: RepositoryProviderType;
  adapterKey: SourceAdapterKey;
  baseUrl: string;
  attributionText: string;
  termsSummary: string;
  supportsInlineEmbed: boolean;
  hasPublicApi: boolean;
  redistributionPermitted: boolean;
  availabilityStatus: SourceAvailabilityStatus;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RepositoryResourceDocument {
  board: ExamBoard;
  qualificationId: string;
  qualification: Qualification;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  syllabusId?: string;
  syllabusCode: string;
  sessionId: string;
  examYear: number;
  examSession: ExamSession;
  componentId?: string;
  paperNumber: string;
  paperVariant: string;
  componentCode: string;
  resourceType: RepositoryResourceType;
  documentTitle: string;
  sourceId: string;
  sourceName: string;
  providerType: RepositoryProviderType;
  sourceUrl?: string;
  allowEmbed: boolean;
  accessPermission: RepositoryAccessPermission;
  isPublicCatalog: boolean;
  availabilityStatus: RepositoryAvailabilityStatus;
  fileFormat: RepositoryFileFormat;
  dedupeKey: string;
  pairedPaperGroupKey: string;
  searchTokens: string[];
  notes?: string;
  createdByUid: string;
  createdAt: string;
  updatedAt: string;
}

export type FirestoreCollectionName =
  | 'profiles'
  | 'subjects'
  | 'syllabuses'
  | 'topics'
  | 'user_subjects'
  | 'resources'
  | 'resource_bookmarks'
  | 'resource_collections'
  | 'resource_collection_items'
  | 'resource_activity'
  | 'admins'
  | 'catalogue_qualifications'
  | 'catalogue_subjects'
  | 'catalogue_syllabuses'
  | 'exam_sessions'
  | 'paper_components'
  | 'resource_sources'
  | 'repository_resources'
  | 'attempts'
  | 'answers'
  | 'scores'
  | 'mistakes'
  | 'flashcards'
  | 'revision_sessions'
  | 'groups'
  | 'group_members';
