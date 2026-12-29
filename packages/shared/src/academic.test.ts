import { describe, expect, it } from 'vitest';
import {
  DEVELOPMENT_EXAMPLE_SEEDS,
  assertNoDuplicateSubject,
  assertValidSyllabusForSubject,
  assertValidTopicHierarchy,
  assertValidUserSubjectCombination,
  authorisedMetadataBundleSchema,
  buildSubjectDocId,
  buildSyllabusDocId,
  buildTopicTree,
  buildUserSubjectDocId,
  computeDaysUntilExam,
  onboardingDraftSchema,
  type Subject,
  type Syllabus,
  type Topic,
} from './academic';

const nowIso = '2026-12-29T00:00:00.000Z';

function makeSubject(overrides: Partial<Subject> = {}): Subject {
  return {
    id: 'sub_u1_cambridge_igcse_math',
    userId: 'user_1',
    board: 'Cambridge International',
    qualification: 'IGCSE',
    subjectCode: 'EXAMPLE-MATH',
    subjectName: 'Mathematics (Development Example)',
    sourceType: 'development_example',
    isSampleData: true,
    createdAt: nowIso,
    updatedAt: nowIso,
    ...overrides,
  };
}

function makeSyllabus(overrides: Partial<Syllabus> = {}): Syllabus {
  return {
    id: 'syl_u1_math_ex01',
    userId: 'user_1',
    subjectId: 'sub_u1_cambridge_igcse_math',
    board: 'Cambridge International',
    qualification: 'IGCSE',
    syllabusCode: 'EX-MATH-01',
    syllabusVersion: 'Development Example Outline',
    sourceType: 'development_example',
    isSampleData: true,
    createdAt: nowIso,
    updatedAt: nowIso,
    ...overrides,
  };
}

function makeTopic(overrides: Partial<Topic> = {}): Topic {
  return {
    id: 'top_1',
    userId: 'user_1',
    subjectId: 'sub_u1_cambridge_igcse_math',
    syllabusId: 'syl_u1_math_ex01',
    parentTopicId: null,
    title: 'Unit 1: Algebra',
    displayOrder: 1,
    depth: 0,
    isSampleData: true,
    createdAt: nowIso,
    updatedAt: nowIso,
    ...overrides,
  };
}

describe('academic domain helpers & relational invariants', () => {
  it('generates deterministic, safe Firebase document IDs', () => {
    const s1 = buildSubjectDocId('user_1', 'Cambridge International', 'IGCSE', 'CUSTOM-01');
    const s2 = buildSubjectDocId('user_1', 'Cambridge International', 'IGCSE', 'custom-01');
    expect(s1).toBe(s2);
    expect(s1).toMatch(/^[a-zA-Z0-9_-]{1,128}$/);

    const syl = buildSyllabusDocId('user_1', s1, 'VER-A', '2026-2028');
    expect(syl).toMatch(/^[a-zA-Z0-9_-]{1,128}$/);

    const us = buildUserSubjectDocId('user_1', s1);
    expect(us).toMatch(/^[a-zA-Z0-9_-]{1,128}$/);
  });

  it('prevents duplicate subjects within the same board and qualification while allowing cross-qualification codes', () => {
    const existing = [makeSubject({ qualification: 'IGCSE', subjectCode: 'SUB-101' })];

    expect(() =>
      assertNoDuplicateSubject(
        { board: 'Cambridge International', qualification: 'IGCSE', subjectCode: 'sub-101' },
        existing,
      ),
    ).toThrow(/already exists/i);

    expect(() =>
      assertNoDuplicateSubject(
        { board: 'Cambridge International', qualification: 'O-Level', subjectCode: 'SUB-101' },
        existing,
      ),
    ).not.toThrow();
  });

  it('validates syllabus ownership, matching board/qualification, and prevents duplicate versions', () => {
    const subject = makeSubject();
    const existingSyllabus = makeSyllabus();

    expect(() =>
      assertValidSyllabusForSubject(
        {
          userId: 'user_1',
          subjectId: subject.id,
          board: 'Cambridge International',
          qualification: 'O-Level',
          syllabusCode: 'EX-NEW',
          syllabusVersion: 'v1',
        },
        subject,
        [existingSyllabus],
      ),
    ).toThrow(/does not match subject/i);

    expect(() =>
      assertValidSyllabusForSubject(
        {
          userId: 'user_2',
          subjectId: subject.id,
          board: 'Cambridge International',
          qualification: 'IGCSE',
          syllabusCode: 'EX-NEW',
          syllabusVersion: 'v1',
        },
        subject,
        [existingSyllabus],
      ),
    ).toThrow(/another student account/i);

    expect(() =>
      assertValidSyllabusForSubject(
        {
          userId: 'user_1',
          subjectId: subject.id,
          board: 'Cambridge International',
          qualification: 'IGCSE',
          syllabusCode: 'ex-math-01',
          syllabusVersion: 'development example outline',
        },
        subject,
        [existingSyllabus],
      ),
    ).toThrow(/already exists/i);

    expect(() =>
      assertValidSyllabusForSubject(
        {
          userId: 'user_1',
          subjectId: subject.id,
          board: 'Cambridge International',
          qualification: 'IGCSE',
          syllabusCode: 'EX-MATH-02',
          syllabusVersion: '2026 Draft',
        },
        subject,
        [existingSyllabus],
      ),
    ).not.toThrow();
  });

  it('enforces valid parent/child topic hierarchy, prevents cycles and excessive depth', () => {
    const subject = makeSubject();
    const syllabus = makeSyllabus();

    const root = makeTopic({ id: 't_root', parentTopicId: null, depth: 0 });
    const child1 = makeTopic({ id: 't_c1', parentTopicId: 't_root', depth: 1 });
    const child2 = makeTopic({ id: 't_c2', parentTopicId: 't_c1', depth: 2 });
    const child3 = makeTopic({ id: 't_c3', parentTopicId: 't_c2', depth: 3 });
    const child4 = makeTopic({ id: 't_c4', parentTopicId: 't_c3', depth: 4 });
    const child5 = makeTopic({ id: 't_c5', parentTopicId: 't_c4', depth: 5 });

    const allTopics = [root, child1, child2, child3, child4, child5];

    expect(
      assertValidTopicHierarchy(
        {
          userId: 'user_1',
          subjectId: subject.id,
          syllabusId: syllabus.id,
          parentTopicId: 't_c1',
        },
        subject,
        syllabus,
        allTopics,
      ),
    ).toBe(2);

    // Self-parent rejection
    expect(() =>
      assertValidTopicHierarchy(
        {
          id: 't_root',
          userId: 'user_1',
          subjectId: subject.id,
          syllabusId: syllabus.id,
          parentTopicId: 't_root',
        },
        subject,
        syllabus,
        allTopics,
      ),
    ).toThrow(/own parent/i);

    // Circular relationship rejection (moving root under its descendant child2)
    expect(() =>
      assertValidTopicHierarchy(
        {
          id: 't_root',
          userId: 'user_1',
          subjectId: subject.id,
          syllabusId: syllabus.id,
          parentTopicId: 't_c2',
        },
        subject,
        syllabus,
        allTopics,
      ),
    ).toThrow(/circular/i);

    // Max depth (> 5) rejection
    expect(() =>
      assertValidTopicHierarchy(
        {
          userId: 'user_1',
          subjectId: subject.id,
          syllabusId: syllabus.id,
          parentTopicId: 't_c5',
        },
        subject,
        syllabus,
        allTopics,
      ),
    ).toThrow(/up to 5 nested levels/i);

    // Cross-syllabus parent rejection
    const otherSyllabusTopic = makeTopic({
      id: 't_other_syl',
      syllabusId: 'syl_other',
      parentTopicId: null,
    });
    expect(() =>
      assertValidTopicHierarchy(
        {
          userId: 'user_1',
          subjectId: subject.id,
          syllabusId: syllabus.id,
          parentTopicId: 't_other_syl',
        },
        subject,
        syllabus,
        [...allTopics, otherSyllabusTopic],
      ),
    ).toThrow(/same syllabus and subject/i);
  });

  it('rejects mismatched board, qualification, or syllabus in user subject selections', () => {
    const igcseSubject = makeSubject({ qualification: 'IGCSE' });
    const validSyllabus = makeSyllabus({ subjectId: igcseSubject.id, qualification: 'IGCSE' });
    const unrelatedSyllabus = makeSyllabus({
      id: 'syl_other',
      subjectId: 'sub_other',
      qualification: 'IGCSE',
    });

    expect(() =>
      assertValidUserSubjectCombination(
        {
          board: 'Cambridge International',
          qualification: 'O-Level',
          subjectId: igcseSubject.id,
          syllabusId: null,
        },
        igcseSubject,
        null,
      ),
    ).toThrow(/belongs to Cambridge International \(IGCSE\)/i);

    expect(() =>
      assertValidUserSubjectCombination(
        {
          board: 'Cambridge International',
          qualification: 'IGCSE',
          subjectId: igcseSubject.id,
          syllabusId: unrelatedSyllabus.id,
        },
        igcseSubject,
        unrelatedSyllabus,
      ),
    ).toThrow(/does not belong to/i);

    expect(() =>
      assertValidUserSubjectCombination(
        {
          board: 'Cambridge International',
          qualification: 'IGCSE',
          subjectId: igcseSubject.id,
          syllabusId: validSyllabus.id,
          examDate: '2027-05-14',
          examSession: 'May/Jun',
        },
        igcseSubject,
        validSyllabus,
      ),
    ).not.toThrow();
  });

  it('builds a sorted parent/child topic tree and computes exam countdowns cleanly', () => {
    const t2 = makeTopic({ id: 't2', title: 'Unit 2', displayOrder: 2, parentTopicId: null });
    const t1 = makeTopic({ id: 't1', title: 'Unit 1', displayOrder: 1, parentTopicId: null });
    const c1b = makeTopic({ id: 'c1b', title: 'Sub B', displayOrder: 2, parentTopicId: 't1' });
    const c1a = makeTopic({ id: 'c1a', title: 'Sub A', displayOrder: 1, parentTopicId: 't1' });

    const tree = buildTopicTree([t2, c1b, t1, c1a]);
    expect(tree).toHaveLength(2);
    expect(tree[0]?.topic.id).toBe('t1');
    expect(tree[0]?.children.map((n) => n.topic.id)).toEqual(['c1a', 'c1b']);
    expect(tree[1]?.topic.id).toBe('t2');

    const ref = new Date('2026-12-29T15:00:00.000Z');
    expect(computeDaysUntilExam('2027-01-03', ref)).toBe(5);
    expect(computeDaysUntilExam('2026-12-29', ref)).toBe(0);
    expect(computeDaysUntilExam('', ref)).toBeNull();
    expect(computeDaysUntilExam('invalid-date', ref)).toBeNull();
  });

  it('validates authorised metadata import bundles and keeps development examples clearly labelled', () => {
    const validBundle = authorisedMetadataBundleSchema.safeParse({
      sourceLabel: 'authorised_manual',
      subjects: [
        {
          board: 'Cambridge International',
          qualification: 'IGCSE',
          subjectCode: 'CUSTOM-PHYS',
          subjectName: 'Physics (School Syllabus Copy)',
          syllabuses: [
            {
              syllabusCode: 'LOCAL-PHYS-A',
              syllabusVersion: 'School Authorised Outline',
              topics: [
                { key: 'unit_1', parentKey: null, title: 'Kinematics', displayOrder: 1 },
                {
                  key: 'unit_1_1',
                  parentKey: 'unit_1',
                  title: 'Velocity-time graphs',
                  displayOrder: 2,
                },
              ],
            },
          ],
        },
      ],
    });
    expect(validBundle.success).toBe(true);

    const draft = onboardingDraftSchema.safeParse({
      step: 3,
      board: 'Cambridge International',
      qualification: 'IGCSE',
      selectedSubjectIds: ['sub_1'],
      dailyGoalMinutes: 60,
      updatedAt: nowIso,
    });
    expect(draft.success).toBe(true);

    // Ensure no official Cambridge syllabus codes are fabricated in development example seeds
    for (const seed of [
      ...DEVELOPMENT_EXAMPLE_SEEDS.IGCSE,
      ...DEVELOPMENT_EXAMPLE_SEEDS['O-Level'],
    ]) {
      expect(seed.subjectCode.startsWith('EXAMPLE-')).toBe(true);
      expect(seed.subjectName).toContain('Development Example');
      expect(seed.syllabusCode.startsWith('EX-')).toBe(true);
    }
  });
});
