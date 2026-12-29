import { describe, expect, it } from 'vitest';
import { AI_MARKING_DISCLAIMER, MISTAKE_CATEGORIES, MISTAKE_DETECTION_SOURCES } from './constants';
import {
  clientEnvSchema,
  firebaseConfigSchema,
  firebaseIdSchema,
  groupSchema,
  markingRequestSchema,
  mistakeSchema,
  profileUpdateSchema,
  serverEnvSchema,
} from './schemas';

describe('shared schemas and constants', () => {
  it('defines all 8 documented mistake categories and 3 detection sources', () => {
    expect(MISTAKE_CATEGORIES).toHaveLength(8);
    expect(MISTAKE_DETECTION_SOURCES).toEqual([
      'student_reported',
      'deterministic_check',
      'ai_suggested',
    ]);
    expect(AI_MARKING_DISCLAIMER).toContain('estimate');
  });

  it('validates client, server, and firebase config schemas', () => {
    const client = clientEnvSchema.parse({});
    expect(client.MODE).toBe('development');

    const server = serverEnvSchema.parse({});
    expect(server.PORT).toBe(3000);
    expect(server.APP_URL).toBe('http://localhost:3000');
    expect(server.GEMINI_API_KEY).toBeUndefined();

    const invalidFb = firebaseConfigSchema.safeParse({ projectId: '' });
    expect(invalidFb.success).toBe(false);
  });

  it('enforces safe Firebase document IDs matching firestore.rules', () => {
    expect(firebaseIdSchema.safeParse('abc_123-XYZ').success).toBe(true);
    expect(firebaseIdSchema.safeParse('../admin').success).toBe(false);
    expect(firebaseIdSchema.safeParse('a'.repeat(129)).success).toBe(false);
  });

  it('validates profile editable bounds matching firebase-blueprint.json', () => {
    const valid = profileUpdateSchema.safeParse({
      displayName: 'Amina K',
      board: 'Cambridge International',
      qualification: 'IGCSE',
      timezone: 'UTC',
      dailyGoalMinutes: 60,
      onboardingCompleted: true,
      onboardingStep: 6,
    });
    expect(valid.success).toBe(true);

    const tooLongName = profileUpdateSchema.safeParse({
      displayName: 'x'.repeat(81),
      board: 'Cambridge International',
      qualification: 'IGCSE',
      timezone: 'UTC',
      dailyGoalMinutes: 60,
    });
    expect(tooLongName.success).toBe(false);

    const invalidGoal = profileUpdateSchema.safeParse({
      displayName: 'Amina',
      board: 'Cambridge International',
      qualification: 'IGCSE',
      timezone: 'UTC',
      dailyGoalMinutes: 5,
    });
    expect(invalidGoal.success).toBe(false);

    const invalidOnboardingStep = profileUpdateSchema.safeParse({
      displayName: 'Amina',
      board: 'Cambridge International',
      qualification: 'IGCSE',
      timezone: 'UTC',
      dailyGoalMinutes: 45,
      onboardingStep: 7,
    });
    expect(invalidOnboardingStep.success).toBe(false);
  });

  it('validates mistake records and defaults groups to private', () => {
    const mistake = mistakeSchema.parse({
      id: 'user-mistake-001',
      userId: 'uid_student_1',
      attemptId: null,
      topicId: 'topic_boolean_logic',
      answerId: null,
      category: 'conceptual_misunderstanding',
      description: 'Reversed AND and OR precedence.',
      detectionSource: 'student_reported',
      confidence: 'medium',
      status: 'open',
      createdAt: '2026-12-29T00:00:00.000Z',
      resolvedAt: null,
    });
    expect(mistake.status).toBe('open');

    const group = groupSchema.parse({
      id: 'group_001',
      name: 'Revision Circle',
      description: 'Private IGCSE practice group',
      createdBy: 'uid_student_1',
      createdAt: '2026-12-29T00:00:00.000Z',
    });
    expect(group.visibility).toBe('private');
  });

  it('requires reference material for AI marking requests', () => {
    const missingRef = markingRequestSchema.safeParse({
      answer: 'My answer',
      maximumMarks: 4,
      referenceMaterial: '   ',
    });
    expect(missingRef.success).toBe(false);
  });
});
