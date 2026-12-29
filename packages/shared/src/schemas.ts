import { z } from 'zod';
import {
  ATTEMPT_STATUSES,
  CONFIDENCE_LEVELS,
  EXAM_BOARDS,
  EXAM_SESSIONS,
  GROUP_ROLES,
  GROUP_VISIBILITIES,
  MISTAKE_CATEGORIES,
  MISTAKE_DETECTION_SOURCES,
  MISTAKE_STATUSES,
  QUALIFICATIONS,
  RESOURCE_SOURCE_TYPES,
  RESOURCE_TYPES,
} from './constants';

export const FIREBASE_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

export const firebaseIdSchema = z
  .string()
  .min(1, 'Identifier is required.')
  .max(128, 'Identifier exceeds maximum length.')
  .regex(FIREBASE_ID_REGEX, 'Identifier contains invalid characters.');

export const firebaseConfigSchema = z.object({
  projectId: z.string().min(1, 'Firebase projectId is missing.'),
  appId: z.string().min(1, 'Firebase appId is missing.'),
  apiKey: z.string().min(1, 'Firebase apiKey is missing.'),
  authDomain: z.string().min(1, 'Firebase authDomain is missing.'),
  firestoreDatabaseId: z.string().min(1, 'Firebase firestoreDatabaseId is missing.'),
  storageBucket: z.string().optional().default(''),
  messagingSenderId: z.string().optional().default(''),
});

export type FirebaseClientConfig = z.infer<typeof firebaseConfigSchema>;

export const clientEnvSchema = z.object({
  MODE: z.string().default('development'),
});

export type ClientEnv = z.infer<typeof clientEnvSchema>;

export const serverEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  APP_URL: z.string().url().default('http://localhost:3000'),
  GEMINI_API_KEY: z.string().min(1).optional().or(z.literal('')),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export const profileSchema = z.object({
  userId: firebaseIdSchema,
  displayName: z
    .string()
    .trim()
    .min(1, 'Display name is required.')
    .max(80, 'Display name must be 80 characters or fewer.'),
  board: z.enum(EXAM_BOARDS),
  qualification: z.enum(QUALIFICATIONS),
  timezone: z.string().trim().min(1).max(64).default('UTC'),
  dailyGoalMinutes: z.number().int().min(10).max(600).default(45),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type Profile = z.infer<typeof profileSchema>;

export const profileUpdateSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, 'Display name is required.')
    .max(80, 'Display name must be 80 characters or fewer.'),
  board: z.enum(EXAM_BOARDS),
  qualification: z.enum(QUALIFICATIONS),
  timezone: z.string().trim().min(1, 'Timezone is required.').max(64),
  dailyGoalMinutes: z.coerce
    .number()
    .int('Daily goal must be a whole number of minutes.')
    .min(10, 'Daily goal must be at least 10 minutes.')
    .max(600, 'Daily goal cannot exceed 600 minutes.'),
});

export type ProfileUpdatePayload = z.infer<typeof profileUpdateSchema>;

export const signInEmailSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

export const signUpEmailSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, 'Display name is required.')
    .max(80, 'Display name must be 80 characters or fewer.'),
  email: z.string().trim().email('Enter a valid email address.'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password must be 128 characters or fewer.'),
});

export const passwordRecoverySchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
});

export const resourceSchema = z.object({
  id: firebaseIdSchema,
  subjectId: firebaseIdSchema,
  syllabusId: firebaseIdSchema.nullable(),
  resourceType: z.enum(RESOURCE_TYPES),
  title: z.string().trim().min(1).max(160),
  year: z.number().int().min(2000).max(2100).nullable(),
  session: z.enum(EXAM_SESSIONS).nullable(),
  variant: z.string().max(12).nullable(),
  component: z.string().max(24).nullable(),
  externalUrl: z.string().url().nullable(),
  sourceType: z.enum(RESOURCE_SOURCE_TYPES),
  isSampleData: z.boolean().default(false),
});

export type Resource = z.infer<typeof resourceSchema>;

export const attemptSchema = z.object({
  id: firebaseIdSchema,
  userId: firebaseIdSchema,
  resourceId: firebaseIdSchema,
  startedAt: z.string().datetime(),
  submittedAt: z.string().datetime().nullable(),
  durationSeconds: z.number().int().min(0),
  status: z.enum(ATTEMPT_STATUSES),
  totalMarks: z.number().int().min(1).max(500).nullable(),
  score: z.number().min(0).max(500).nullable(),
});

export type Attempt = z.infer<typeof attemptSchema>;

export const mistakeSchema = z.object({
  id: firebaseIdSchema,
  userId: firebaseIdSchema,
  attemptId: firebaseIdSchema.nullable(),
  topicId: firebaseIdSchema,
  answerId: firebaseIdSchema.nullable(),
  category: z.enum(MISTAKE_CATEGORIES),
  description: z.string().trim().min(1).max(1000),
  detectionSource: z.enum(MISTAKE_DETECTION_SOURCES),
  confidence: z.enum(CONFIDENCE_LEVELS),
  status: z.enum(MISTAKE_STATUSES),
  createdAt: z.string().datetime(),
  resolvedAt: z.string().datetime().nullable(),
});

export type Mistake = z.infer<typeof mistakeSchema>;

export const markingRequestSchema = z.object({
  answer: z.string().trim().min(1).max(8000),
  maximumMarks: z.number().int().min(1).max(100),
  referenceMaterial: z.string().trim().min(1).max(16000),
});

export type MarkingRequest = z.infer<typeof markingRequestSchema>;

export const markingResultSchema = z.object({
  estimatedMarks: z.number().min(0).nullable(),
  missingPoints: z.array(z.string()),
  feedback: z.string(),
  confidence: z.enum(CONFIDENCE_LEVELS),
});

export type MarkingResult = z.infer<typeof markingResultSchema>;

export const groupSchema = z.object({
  id: firebaseIdSchema,
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(400),
  createdBy: firebaseIdSchema,
  visibility: z.enum(GROUP_VISIBILITIES).default('private'),
  createdAt: z.string().datetime(),
});

export type Group = z.infer<typeof groupSchema>;

export const groupMemberSchema = z.object({
  id: firebaseIdSchema,
  groupId: firebaseIdSchema,
  userId: firebaseIdSchema,
  role: z.enum(GROUP_ROLES),
  joinedAt: z.string().datetime(),
});

export type GroupMember = z.infer<typeof groupMemberSchema>;
