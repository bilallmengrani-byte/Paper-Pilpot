import type {
  AttemptStatus,
  ConfidenceLevel,
  ExamBoard,
  GroupRole,
  GroupVisibility,
  MistakeCategory,
  MistakeDetectionSource,
  MistakeStatus,
  Qualification,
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
  createdAt: string;
  updatedAt: string;
}

export interface ProfileUpdateInput {
  displayName: string;
  board: ExamBoard;
  qualification: Qualification;
  timezone: string;
  dailyGoalMinutes: number;
}

export interface UserSubjectDocument {
  userId: string;
  subjectCode: string;
  subjectName: string;
  examDate?: string;
  syllabusCode?: string;
  createdAt: string;
}

export interface AttemptDocument {
  userId: string;
  paperId: string;
  paperTitle?: string;
  subjectCode: string;
  durationSeconds?: number;
  status: AttemptStatus;
  totalMarks?: number;
  score?: number;
  answers?: string;
  startedAt: string;
  submittedAt?: string;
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

export type FirestoreCollectionName =
  | 'profiles'
  | 'user_subjects'
  | 'attempts'
  | 'mistakes'
  | 'flashcards'
  | 'revision_sessions'
  | 'groups'
  | 'group_members';
