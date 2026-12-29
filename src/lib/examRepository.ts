import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import {
  assertValidAttemptTransition,
  buildAnswerDocId,
  buildAttemptDocId,
  buildScoreDocId,
  clampElapsedSeconds,
  computeAnswerStats,
  computeScorePercentage,
  createAttemptInputSchema,
  DEFAULT_PAPER_NOTES_REF,
  recordScoreInputSchema,
  saveAnswerInputSchema,
  type AnswerDocument,
  type AnswerDraft,
  type AttemptDocument,
  type AttemptResourceSource,
  type AttemptStatus,
  type CreateAttemptInput,
  type Qualification,
  type RecordScoreInput,
  type ResourceStorageKind,
  type ScoreDocument,
} from '@paperpilot/shared';
import { clearExamDraftLocally } from './examAutosave';
import { handleFirestoreError, OperationType, requireFirestore } from './firebase';
import { assertAuthenticatedOwner } from './profiles';

export interface ExamAttemptRecord extends AttemptDocument {
  id: string;
}

export interface ExamAnswerRecord extends AnswerDocument {
  id: string;
}

export interface ExamScoreRecord extends ScoreDocument {
  id: string;
}

export interface ExamAttemptDetail {
  attempt: ExamAttemptRecord;
  answers: AnswerDraft[];
  score: ExamScoreRecord | null;
}

function toIsoTimestamp(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') {
    return value;
  }
  return new Date().toISOString();
}

function parseAttemptRecord(id: string, raw: DocumentData, expectedUid: string): ExamAttemptRecord {
  const rawStatus = raw.status;
  const status: AttemptStatus =
    rawStatus === 'in_progress' ||
    rawStatus === 'paused' ||
    rawStatus === 'submitted' ||
    rawStatus === 'abandoned'
      ? rawStatus
      : 'in_progress';

  const rawSource = raw.resourceSource;
  const resourceSource: AttemptResourceSource =
    rawSource === 'cambridge_repository' ? 'cambridge_repository' : 'personal_library';

  const rawStorage = raw.storageKind;
  const storageKind: ResourceStorageKind =
    rawStorage === 'student_file' ||
    rawStorage === 'external_link' ||
    rawStorage === 'metadata_only'
      ? rawStorage
      : 'metadata_only';

  const startedAt = toIsoTimestamp(raw.startedAt);
  const updatedAt = toIsoTimestamp(raw.updatedAt ?? raw.lastActiveAt ?? raw.startedAt);
  const elapsedSeconds =
    typeof raw.elapsedSeconds === 'number'
      ? clampElapsedSeconds(raw.elapsedSeconds)
      : typeof raw.durationSeconds === 'number'
        ? clampElapsedSeconds(raw.durationSeconds)
        : 0;

  return {
    id,
    userId: typeof raw.userId === 'string' ? raw.userId : expectedUid,
    paperId: typeof raw.paperId === 'string' ? raw.paperId : 'unknown',
    paperTitle: typeof raw.paperTitle === 'string' ? raw.paperTitle : undefined,
    resourceSource,
    storageKind,
    subjectCode: typeof raw.subjectCode === 'string' ? raw.subjectCode : 'GEN',
    subjectName: typeof raw.subjectName === 'string' ? raw.subjectName : undefined,
    qualification:
      raw.qualification === 'IGCSE' ||
      raw.qualification === 'O-Level' ||
      raw.qualification === 'AS-Level' ||
      raw.qualification === 'A-Level'
        ? (raw.qualification as Qualification)
        : undefined,
    paperCode: typeof raw.paperCode === 'string' ? raw.paperCode : undefined,
    instructionsNote: typeof raw.instructionsNote === 'string' ? raw.instructionsNote : undefined,
    targetDurationSeconds:
      typeof raw.targetDurationSeconds === 'number' ? raw.targetDurationSeconds : undefined,
    elapsedSeconds,
    status,
    questionCount: typeof raw.questionCount === 'number' ? raw.questionCount : 1,
    answeredCount: typeof raw.answeredCount === 'number' ? raw.answeredCount : 0,
    flaggedCount: typeof raw.flaggedCount === 'number' ? raw.flaggedCount : 0,
    totalMarks: typeof raw.totalMarks === 'number' ? raw.totalMarks : undefined,
    score: typeof raw.score === 'number' ? raw.score : undefined,
    scoreIsStudentEntered:
      typeof raw.scoreIsStudentEntered === 'boolean' ? raw.scoreIsStudentEntered : undefined,
    startedAt,
    lastActiveAt: toIsoTimestamp(raw.lastActiveAt ?? raw.startedAt),
    pausedAt: raw.pausedAt ? toIsoTimestamp(raw.pausedAt) : undefined,
    submittedAt: raw.submittedAt ? toIsoTimestamp(raw.submittedAt) : undefined,
    abandonedAt: raw.abandonedAt ? toIsoTimestamp(raw.abandonedAt) : undefined,
    updatedAt,
  };
}

function parseAnswerDraft(id: string, raw: DocumentData): AnswerDraft {
  const updatedIso = toIsoTimestamp(raw.updatedAt ?? raw.createdAt);
  return {
    id,
    questionReference:
      typeof raw.questionReference === 'string' ? raw.questionReference : DEFAULT_PAPER_NOTES_REF,
    displayOrder: typeof raw.displayOrder === 'number' ? raw.displayOrder : 0,
    answerType: raw.answerType === 'structured_response' ? 'structured_response' : 'text_note',
    content: typeof raw.content === 'string' ? raw.content : '',
    flaggedForReview: Boolean(raw.flaggedForReview),
    localUpdatedAt: updatedIso,
    dirty: false,
  };
}

function parseScoreRecord(id: string, raw: DocumentData, expectedUid: string): ExamScoreRecord {
  return {
    id,
    userId: typeof raw.userId === 'string' ? raw.userId : expectedUid,
    attemptId: typeof raw.attemptId === 'string' ? raw.attemptId : '',
    awardedMarks: typeof raw.awardedMarks === 'number' ? raw.awardedMarks : 0,
    totalMarks: typeof raw.totalMarks === 'number' ? raw.totalMarks : 1,
    percentage: typeof raw.percentage === 'number' ? raw.percentage : 0,
    markingMethod: 'manual_student',
    isStudentEntered: true,
    gradeNote: typeof raw.gradeNote === 'string' ? raw.gradeNote : undefined,
    notes: typeof raw.notes === 'string' ? raw.notes : undefined,
    recordedAt: toIsoTimestamp(raw.recordedAt),
    updatedAt: toIsoTimestamp(raw.updatedAt ?? raw.recordedAt),
  };
}

export async function fetchAttemptHistory(ownerUid: string): Promise<ExamAttemptRecord[]> {
  assertAuthenticatedOwner(ownerUid);
  const db = requireFirestore();
  try {
    const q = query(collection(db, 'attempts'), where('userId', '==', ownerUid));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => parseAttemptRecord(d.id, d.data(), ownerUid));
    return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'attempts');
  }
}

export async function fetchAttemptDetail(
  ownerUid: string,
  attemptId: string,
): Promise<ExamAttemptDetail> {
  assertAuthenticatedOwner(ownerUid);
  const db = requireFirestore();

  let attempt: ExamAttemptRecord;
  try {
    const attemptSnap = await getDoc(doc(db, 'attempts', attemptId));
    if (!attemptSnap.exists()) {
      throw new Error('This exam attempt could not be found.');
    }
    const raw = attemptSnap.data();
    if (raw.userId !== ownerUid) {
      throw new Error('Permission denied: this attempt belongs to another account.');
    }
    attempt = parseAttemptRecord(attemptSnap.id, raw, ownerUid);
  } catch (err) {
    if (err instanceof Error && err.message.includes('could not be found')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.GET, `attempts/${attemptId}`);
  }

  let answers: AnswerDraft[] = [];
  try {
    const answersQuery = query(
      collection(db, 'answers'),
      where('userId', '==', ownerUid),
      where('attemptId', '==', attemptId),
    );
    const answersSnap = await getDocs(answersQuery);
    answers = answersSnap.docs
      .map((d) => parseAnswerDraft(d.id, d.data()))
      .sort((a, b) => a.displayOrder - b.displayOrder);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'answers');
  }

  let score: ExamScoreRecord | null = null;
  try {
    const scoreSnap = await getDoc(doc(db, 'scores', buildScoreDocId(attemptId)));
    if (scoreSnap.exists()) {
      score = parseScoreRecord(scoreSnap.id, scoreSnap.data(), ownerUid);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `scores/${buildScoreDocId(attemptId)}`);
  }

  return { attempt, answers, score };
}

export async function createExamAttempt(
  ownerUid: string,
  rawInput: CreateAttemptInput,
): Promise<ExamAttemptDetail> {
  assertAuthenticatedOwner(ownerUid);
  const input = createAttemptInputSchema.parse(rawInput);
  const db = requireFirestore();

  const attemptId = buildAttemptDocId(ownerUid);
  const defaultAnswerId = buildAnswerDocId(attemptId, DEFAULT_PAPER_NOTES_REF);
  const targetDurationSeconds = input.targetDurationMinutes
    ? input.targetDurationMinutes * 60
    : undefined;

  const attemptPayload: Record<string, unknown> = {
    userId: ownerUid,
    paperId: input.paperId,
    paperTitle: input.paperTitle,
    resourceSource: input.resourceSource,
    storageKind: input.storageKind,
    subjectCode: input.subjectCode,
    elapsedSeconds: 0,
    status: 'in_progress',
    questionCount: 1,
    answeredCount: 0,
    flaggedCount: 0,
    startedAt: serverTimestamp(),
    lastActiveAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.subjectName) attemptPayload.subjectName = input.subjectName;
  if (input.qualification) attemptPayload.qualification = input.qualification;
  if (input.paperCode) attemptPayload.paperCode = input.paperCode;
  if (input.instructionsNote) attemptPayload.instructionsNote = input.instructionsNote;
  if (targetDurationSeconds) attemptPayload.targetDurationSeconds = targetDurationSeconds;

  const defaultAnswerPayload = {
    userId: ownerUid,
    attemptId,
    questionReference: DEFAULT_PAPER_NOTES_REF,
    displayOrder: 0,
    answerType: 'text_note' as const,
    content: '',
    flaggedForReview: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'attempts', attemptId), attemptPayload);
    // Create the default Paper Notes answer after the parent attempt exists so rules get() succeeds
    await setDoc(doc(db, 'answers', defaultAnswerId), defaultAnswerPayload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `attempts/${attemptId}`);
  }

  const nowIso = new Date().toISOString();
  const attempt: ExamAttemptRecord = {
    id: attemptId,
    userId: ownerUid,
    paperId: input.paperId,
    paperTitle: input.paperTitle,
    resourceSource: input.resourceSource,
    storageKind: input.storageKind,
    subjectCode: input.subjectCode,
    subjectName: input.subjectName,
    qualification: input.qualification,
    paperCode: input.paperCode,
    instructionsNote: input.instructionsNote,
    targetDurationSeconds,
    elapsedSeconds: 0,
    status: 'in_progress',
    questionCount: 1,
    answeredCount: 0,
    flaggedCount: 0,
    startedAt: nowIso,
    lastActiveAt: nowIso,
    updatedAt: nowIso,
  };

  const defaultAnswer: AnswerDraft = {
    id: defaultAnswerId,
    questionReference: DEFAULT_PAPER_NOTES_REF,
    displayOrder: 0,
    answerType: 'text_note',
    content: '',
    flaggedForReview: false,
    localUpdatedAt: nowIso,
    dirty: false,
  };

  return { attempt, answers: [defaultAnswer], score: null };
}

export interface SyncAttemptProgressOptions {
  ownerUid: string;
  attemptId: string;
  currentStatus: AttemptStatus;
  nextStatus?: AttemptStatus;
  elapsedSeconds: number;
  allAnswers: readonly AnswerDraft[];
  existingRemoteAnswerIds: ReadonlySet<string>;
  deletedAnswerIds?: readonly string[];
}

/**
 * Atomically flushes dirty answers, removes deleted custom question refs,
 * updates summary counts and elapsed time, and optionally transitions attempt status.
 * Uses a single writeBatch so final answer saves + submission happen atomically.
 */
export async function syncAttemptProgress(
  options: SyncAttemptProgressOptions,
): Promise<{ updatedAt: string; persistedAnswerIds: Set<string> }> {
  const {
    ownerUid,
    attemptId,
    currentStatus,
    nextStatus = currentStatus,
    elapsedSeconds,
    allAnswers,
    existingRemoteAnswerIds,
    deletedAnswerIds = [],
  } = options;

  assertAuthenticatedOwner(ownerUid);
  assertValidAttemptTransition(currentStatus, nextStatus);

  const db = requireFirestore();
  const batch = writeBatch(db);
  const persistedAnswerIds = new Set<string>(existingRemoteAnswerIds);

  for (const ans of allAnswers) {
    if (!ans.dirty && existingRemoteAnswerIds.has(ans.id)) {
      continue;
    }
    const validated = saveAnswerInputSchema.parse({
      questionReference: ans.questionReference,
      displayOrder: ans.displayOrder,
      answerType: ans.answerType,
      content: ans.content,
      flaggedForReview: ans.flaggedForReview,
    });

    const ansRef = doc(db, 'answers', ans.id);
    if (existingRemoteAnswerIds.has(ans.id)) {
      batch.update(ansRef, {
        questionReference: validated.questionReference,
        displayOrder: validated.displayOrder,
        answerType: validated.answerType,
        content: validated.content,
        flaggedForReview: validated.flaggedForReview,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(ansRef, {
        userId: ownerUid,
        attemptId,
        questionReference: validated.questionReference,
        displayOrder: validated.displayOrder,
        answerType: validated.answerType,
        content: validated.content,
        flaggedForReview: validated.flaggedForReview,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    persistedAnswerIds.add(ans.id);
  }

  for (const delId of deletedAnswerIds) {
    if (existingRemoteAnswerIds.has(delId)) {
      batch.delete(doc(db, 'answers', delId));
      persistedAnswerIds.delete(delId);
    }
  }

  const stats = computeAnswerStats(allAnswers);
  const attemptUpdate: Record<string, unknown> = {
    elapsedSeconds: clampElapsedSeconds(elapsedSeconds),
    status: nextStatus,
    questionCount: stats.questionCount,
    answeredCount: stats.answeredCount,
    flaggedCount: stats.flaggedCount,
    lastActiveAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (nextStatus === 'paused') {
    attemptUpdate.pausedAt = serverTimestamp();
  } else if (nextStatus === 'submitted') {
    attemptUpdate.submittedAt = serverTimestamp();
  } else if (nextStatus === 'abandoned') {
    attemptUpdate.abandonedAt = serverTimestamp();
  }

  batch.update(doc(db, 'attempts', attemptId), attemptUpdate);

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `attempts/${attemptId}`);
  }

  if (nextStatus === 'submitted' || nextStatus === 'abandoned') {
    clearExamDraftLocally(ownerUid, attemptId);
  }

  return { updatedAt: new Date().toISOString(), persistedAnswerIds };
}

export async function recordManualScore(
  ownerUid: string,
  attemptId: string,
  attemptStatus: AttemptStatus,
  rawInput: RecordScoreInput,
  hasExistingScore: boolean,
): Promise<ExamScoreRecord> {
  assertAuthenticatedOwner(ownerUid);
  if (attemptStatus !== 'submitted') {
    throw new Error('Scores can only be recorded after an attempt is submitted.');
  }

  const validated = recordScoreInputSchema.parse(rawInput);
  const percentage = computeScorePercentage(validated.awardedMarks, validated.totalMarks);
  const scoreId = buildScoreDocId(attemptId);
  const db = requireFirestore();
  const batch = writeBatch(db);

  const scoreRef = doc(db, 'scores', scoreId);
  if (hasExistingScore) {
    const updatePayload: Record<string, unknown> = {
      awardedMarks: validated.awardedMarks,
      totalMarks: validated.totalMarks,
      percentage,
      markingMethod: 'manual_student',
      isStudentEntered: true,
      updatedAt: serverTimestamp(),
    };
    if (validated.gradeNote !== undefined && validated.gradeNote.length > 0) {
      updatePayload.gradeNote = validated.gradeNote;
    }
    if (validated.notes !== undefined && validated.notes.length > 0) {
      updatePayload.notes = validated.notes;
    }
    batch.update(scoreRef, updatePayload);
  } else {
    const createPayload: Record<string, unknown> = {
      userId: ownerUid,
      attemptId,
      awardedMarks: validated.awardedMarks,
      totalMarks: validated.totalMarks,
      percentage,
      markingMethod: 'manual_student',
      isStudentEntered: true,
      recordedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (validated.gradeNote) createPayload.gradeNote = validated.gradeNote;
    if (validated.notes) createPayload.notes = validated.notes;
    batch.set(scoreRef, createPayload);
  }

  batch.update(doc(db, 'attempts', attemptId), {
    score: validated.awardedMarks,
    totalMarks: validated.totalMarks,
    scoreIsStudentEntered: true,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `scores/${scoreId}`);
  }

  const nowIso = new Date().toISOString();
  return {
    id: scoreId,
    userId: ownerUid,
    attemptId,
    awardedMarks: validated.awardedMarks,
    totalMarks: validated.totalMarks,
    percentage,
    markingMethod: 'manual_student',
    isStudentEntered: true,
    gradeNote: validated.gradeNote || undefined,
    notes: validated.notes || undefined,
    recordedAt: nowIso,
    updatedAt: nowIso,
  };
}

export async function deleteExamAttempt(ownerUid: string, attemptId: string): Promise<void> {
  assertAuthenticatedOwner(ownerUid);
  const db = requireFirestore();
  try {
    // Clean up score first if present
    const scoreRef = doc(db, 'scores', buildScoreDocId(attemptId));
    const scoreSnap = await getDoc(scoreRef);
    if (scoreSnap.exists()) {
      await deleteDoc(scoreRef);
    }

    // Answers can only be deleted while the parent attempt is active (per Firestore rules);
    // for submitted/abandoned attempts we remove the attempt document directly.
    const attemptSnap = await getDoc(doc(db, 'attempts', attemptId));
    if (attemptSnap.exists()) {
      const status = attemptSnap.data().status;
      if (status === 'in_progress' || status === 'paused') {
        const answersQuery = query(
          collection(db, 'answers'),
          where('userId', '==', ownerUid),
          where('attemptId', '==', attemptId),
        );
        const answersSnap = await getDocs(answersQuery);
        const batch = writeBatch(db);
        answersSnap.docs.forEach((d) => batch.delete(d.ref));
        batch.delete(doc(db, 'attempts', attemptId));
        await batch.commit();
      } else {
        await deleteDoc(doc(db, 'attempts', attemptId));
      }
    }
    clearExamDraftLocally(ownerUid, attemptId);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `attempts/${attemptId}`);
  }
}
