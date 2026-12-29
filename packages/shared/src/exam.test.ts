import { describe, expect, it } from 'vitest';
import {
  assertValidAttemptTransition,
  buildAnswerDocId,
  buildAttemptDocId,
  buildScoreDocId,
  canTransitionAttemptStatus,
  clampElapsedSeconds,
  computeAnswerStats,
  computeRemainingSeconds,
  computeScorePercentage,
  createAttemptInputSchema,
  formatDurationClock,
  isActiveAttemptStatus,
  isTerminalAttemptStatus,
  mergeRemoteAndLocalAnswers,
  recordScoreInputSchema,
  type AnswerDraft,
  type ExamDraftSnapshot,
} from './exam';

describe('Exam attempt finite-state transitions', () => {
  it('allows valid active lifecycle transitions', () => {
    expect(canTransitionAttemptStatus('in_progress', 'paused')).toBe(true);
    expect(canTransitionAttemptStatus('paused', 'in_progress')).toBe(true);
    expect(canTransitionAttemptStatus('in_progress', 'submitted')).toBe(true);
    expect(canTransitionAttemptStatus('paused', 'submitted')).toBe(true);
    expect(canTransitionAttemptStatus('in_progress', 'abandoned')).toBe(true);
    expect(canTransitionAttemptStatus('paused', 'abandoned')).toBe(true);
    expect(isActiveAttemptStatus('in_progress')).toBe(true);
    expect(isActiveAttemptStatus('paused')).toBe(true);
  });

  it('locks terminal states against any outgoing edit or transition', () => {
    expect(isTerminalAttemptStatus('submitted')).toBe(true);
    expect(isTerminalAttemptStatus('abandoned')).toBe(true);

    expect(canTransitionAttemptStatus('submitted', 'in_progress')).toBe(false);
    expect(canTransitionAttemptStatus('submitted', 'paused')).toBe(false);
    expect(canTransitionAttemptStatus('submitted', 'abandoned')).toBe(false);
    expect(canTransitionAttemptStatus('submitted', 'submitted')).toBe(false);

    expect(canTransitionAttemptStatus('abandoned', 'in_progress')).toBe(false);
    expect(canTransitionAttemptStatus('abandoned', 'submitted')).toBe(false);

    expect(() => assertValidAttemptTransition('submitted', 'in_progress')).toThrow(/submitted/);
    expect(() => assertValidAttemptTransition('abandoned', 'submitted')).toThrow(/abandoned/);
  });
});

describe('Deterministic document IDs & timer math', () => {
  it('generates safe Firestore document IDs', () => {
    const attemptId = buildAttemptDocId('user_abc123', 'rand42');
    expect(attemptId).toMatch(/^[a-zA-Z0-9_-]{1,128}$/);
    expect(attemptId.startsWith('att_')).toBe(true);

    const ansIdA = buildAnswerDocId(attemptId, 'Q1 (a)');
    const ansIdB = buildAnswerDocId(attemptId, '  q1 (a)  ');
    expect(ansIdA).toBe(ansIdB);
    expect(ansIdA).toMatch(/^[a-zA-Z0-9_-]{1,128}$/);

    const scoreId = buildScoreDocId(attemptId);
    expect(scoreId).toBe(`scr_${attemptId}`);
  });

  it('formats elapsed stopwatch and countdown clocks accurately', () => {
    expect(formatDurationClock(0)).toBe('00:00');
    expect(formatDurationClock(65)).toBe('01:05');
    expect(formatDurationClock(3661)).toBe('01:01:01');
    expect(formatDurationClock(-10)).toBe('00:00');

    expect(computeRemainingSeconds(undefined, 120)).toBeNull();
    expect(computeRemainingSeconds(3600, 900)).toBe(2700);
    expect(computeRemainingSeconds(600, 900)).toBe(0);
    expect(clampElapsedSeconds(-5)).toBe(0);
    expect(clampElapsedSeconds(999999)).toBe(36000);
  });
});

describe('Attempt creation & manual student-entered score validation', () => {
  it('validates createAttemptInputSchema cleanly', () => {
    const valid = createAttemptInputSchema.safeParse({
      paperId: 'res_0478_s24_qp_11',
      paperTitle: '0478 Computer Science Paper 11',
      resourceSource: 'cambridge_repository',
      storageKind: 'external_link',
      subjectCode: '0478',
      qualification: 'IGCSE',
      targetDurationMinutes: 105,
    });
    expect(valid.success).toBe(true);

    const badDuration = createAttemptInputSchema.safeParse({
      paperId: 'res_1',
      paperTitle: 'Test',
      resourceSource: 'personal_library',
      storageKind: 'student_file',
      subjectCode: '0580',
      targetDurationMinutes: 900,
    });
    expect(badDuration.success).toBe(false);
  });

  it('enforces bounds and explicit student-entered flag on manual scores', () => {
    const valid = recordScoreInputSchema.safeParse({
      awardedMarks: 62.5,
      totalMarks: 75,
      gradeNote: 'A',
      notes: 'Missed 2 marks on binary shift explanation.',
      markingMethod: 'manual_student',
      isStudentEntered: true,
    });
    expect(valid.success).toBe(true);
    expect(computeScorePercentage(62.5, 75)).toBe(83.3);

    const exceedsTotal = recordScoreInputSchema.safeParse({
      awardedMarks: 80,
      totalMarks: 75,
      markingMethod: 'manual_student',
      isStudentEntered: true,
    });
    expect(exceedsTotal.success).toBe(false);

    const negativeMarks = recordScoreInputSchema.safeParse({
      awardedMarks: -1,
      totalMarks: 75,
      markingMethod: 'manual_student',
      isStudentEntered: true,
    });
    expect(negativeMarks.success).toBe(false);

    const forgedOfficial = recordScoreInputSchema.safeParse({
      awardedMarks: 50,
      totalMarks: 75,
      markingMethod: 'official_cambridge',
      isStudentEntered: true,
    });
    expect(forgedOfficial.success).toBe(false);

    const forgedNonStudent = recordScoreInputSchema.safeParse({
      awardedMarks: 50,
      totalMarks: 75,
      markingMethod: 'manual_student',
      isStudentEntered: false,
    });
    expect(forgedNonStudent.success).toBe(false);
  });
});

describe('Resilient autosave draft merge & stats', () => {
  it('preserves dirty local edits and offline-added sections over older remote docs', () => {
    const remoteAnswers: AnswerDraft[] = [
      {
        id: 'ans_1',
        questionReference: 'Paper Notes',
        displayOrder: 0,
        answerType: 'text_note',
        content: 'Old synced text',
        flaggedForReview: false,
        localUpdatedAt: '2026-12-29T10:00:00.000Z',
        dirty: false,
      },
      {
        id: 'ans_2',
        questionReference: 'Q1',
        displayOrder: 1,
        answerType: 'structured_response',
        content: 'Synced Q1',
        flaggedForReview: false,
        localUpdatedAt: '2026-12-29T10:01:00.000Z',
        dirty: false,
      },
    ];

    const localSnapshot: ExamDraftSnapshot = {
      attemptId: 'att_1',
      userId: 'uid_1',
      elapsedSeconds: 420,
      activeAnswerId: 'ans_3',
      pendingSync: true,
      lastSavedLocalAt: '2026-12-29T10:05:00.000Z',
      answers: [
        {
          ...remoteAnswers[0]!,
          content: 'Newer offline text',
          flaggedForReview: true,
          localUpdatedAt: '2026-12-29T10:04:00.000Z',
          dirty: true,
        },
        {
          id: 'ans_3',
          questionReference: 'Q2',
          displayOrder: 2,
          answerType: 'structured_response',
          content: 'Draft added while offline',
          flaggedForReview: false,
          localUpdatedAt: '2026-12-29T10:05:00.000Z',
          dirty: true,
        },
      ],
    };

    const merged = mergeRemoteAndLocalAnswers(remoteAnswers, localSnapshot);
    expect(merged).toHaveLength(3);
    expect(merged[0]?.content).toBe('Newer offline text');
    expect(merged[0]?.flaggedForReview).toBe(true);
    expect(merged[0]?.dirty).toBe(true);
    expect(merged[1]?.content).toBe('Synced Q1');
    expect(merged[1]?.dirty).toBe(false);
    expect(merged[2]?.questionReference).toBe('Q2');
    expect(merged[2]?.dirty).toBe(true);

    const stats = computeAnswerStats(merged);
    expect(stats).toEqual({
      questionCount: 3,
      answeredCount: 3,
      flaggedCount: 1,
    });
  });
});
