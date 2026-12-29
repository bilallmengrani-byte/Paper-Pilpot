import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import {
  assertNoDuplicateSubject,
  assertValidSyllabusForSubject,
  assertValidTopicHierarchy,
  assertValidUserSubjectCombination,
  authorisedMetadataBundleSchema,
  buildSubjectDocId,
  buildSyllabusDocId,
  buildUserSubjectDocId,
  createSubjectInputSchema,
  createSyllabusInputSchema,
  createTopicInputSchema,
  DEVELOPMENT_EXAMPLE_SEEDS,
  onboardingDraftSchema,
  subjectSchema,
  syllabusSchema,
  topicSchema,
  userSubjectSchema,
  userSubjectSelectionSchema,
  type AuthorisedMetadataBundle,
  type CreateSubjectInput,
  type CreateSyllabusInput,
  type CreateTopicInput,
  type OnboardingDraft,
  type Qualification,
  type Subject,
  type Syllabus,
  type Topic,
  type UserSubject,
  type UserSubjectSelection,
} from '@paperpilot/shared';
import { handleFirestoreError, OperationType, requireFirestore } from './firebase';
import { assertAuthenticatedOwner } from './profiles';

export interface AcademicWorkspaceState {
  subjects: Subject[];
  syllabuses: Syllabus[];
  topics: Topic[];
  userSubjects: UserSubject[];
}

function formatTimestamp(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') {
    return value;
  }
  return new Date().toISOString();
}

function generateDocId(prefix: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 20)
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${randomPart}`.slice(0, 128);
}

function parseSubjectDoc(id: string, raw: DocumentData, expectedUid: string): Subject {
  return subjectSchema.parse({
    id,
    userId: typeof raw.userId === 'string' ? raw.userId : expectedUid,
    board: raw.board,
    qualification: raw.qualification,
    subjectCode: raw.subjectCode,
    subjectName: raw.subjectName,
    sourceType: raw.sourceType ?? 'student_custom',
    isSampleData: Boolean(raw.isSampleData),
    createdAt: formatTimestamp(raw.createdAt),
    updatedAt: formatTimestamp(raw.updatedAt ?? raw.createdAt),
  });
}

function parseSyllabusDoc(id: string, raw: DocumentData, expectedUid: string): Syllabus {
  return syllabusSchema.parse({
    id,
    userId: typeof raw.userId === 'string' ? raw.userId : expectedUid,
    subjectId: raw.subjectId,
    board: raw.board,
    qualification: raw.qualification,
    syllabusCode: raw.syllabusCode,
    syllabusVersion: raw.syllabusVersion,
    effectiveFrom: typeof raw.effectiveFrom === 'string' ? raw.effectiveFrom : undefined,
    effectiveTo: typeof raw.effectiveTo === 'string' ? raw.effectiveTo : undefined,
    sourceType: raw.sourceType ?? 'authorised_manual',
    isSampleData: Boolean(raw.isSampleData),
    createdAt: formatTimestamp(raw.createdAt),
    updatedAt: formatTimestamp(raw.updatedAt ?? raw.createdAt),
  });
}

function parseTopicDoc(id: string, raw: DocumentData, expectedUid: string): Topic {
  return topicSchema.parse({
    id,
    userId: typeof raw.userId === 'string' ? raw.userId : expectedUid,
    subjectId: raw.subjectId,
    syllabusId: raw.syllabusId,
    parentTopicId: typeof raw.parentTopicId === 'string' ? raw.parentTopicId : null,
    title: raw.title,
    description: typeof raw.description === 'string' ? raw.description : undefined,
    displayOrder: typeof raw.displayOrder === 'number' ? raw.displayOrder : 0,
    depth: typeof raw.depth === 'number' ? raw.depth : 0,
    isSampleData: Boolean(raw.isSampleData),
    createdAt: formatTimestamp(raw.createdAt),
    updatedAt: formatTimestamp(raw.updatedAt ?? raw.createdAt),
  });
}

function parseUserSubjectDoc(id: string, raw: DocumentData, expectedUid: string): UserSubject {
  return userSubjectSchema.parse({
    id,
    userId: typeof raw.userId === 'string' ? raw.userId : expectedUid,
    board: raw.board ?? 'Cambridge International',
    qualification: raw.qualification ?? 'IGCSE',
    subjectId: raw.subjectId ?? id,
    subjectCode: raw.subjectCode,
    subjectName: raw.subjectName,
    syllabusId: typeof raw.syllabusId === 'string' ? raw.syllabusId : null,
    syllabusCode: typeof raw.syllabusCode === 'string' ? raw.syllabusCode : undefined,
    syllabusVersion: typeof raw.syllabusVersion === 'string' ? raw.syllabusVersion : undefined,
    examDate: typeof raw.examDate === 'string' ? raw.examDate : undefined,
    examSession: typeof raw.examSession === 'string' ? raw.examSession : undefined,
    isSampleData: Boolean(raw.isSampleData),
    createdAt: formatTimestamp(raw.createdAt),
    updatedAt: formatTimestamp(raw.updatedAt ?? raw.createdAt),
  });
}

export async function fetchAcademicWorkspace(userId: string): Promise<AcademicWorkspaceState> {
  const ownerUid = assertAuthenticatedOwner(userId);
  const firestore = requireFirestore();

  try {
    const [subjectsSnap, syllabusesSnap, topicsSnap, userSubjectsSnap] = await Promise.all([
      getDocs(
        query(collection(firestore, 'subjects'), where('userId', '==', ownerUid), limit(100)),
      ),
      getDocs(
        query(collection(firestore, 'syllabuses'), where('userId', '==', ownerUid), limit(150)),
      ),
      getDocs(query(collection(firestore, 'topics'), where('userId', '==', ownerUid), limit(250))),
      getDocs(
        query(collection(firestore, 'user_subjects'), where('userId', '==', ownerUid), limit(50)),
      ),
    ]);

    const subjects = subjectsSnap.docs
      .map((d) => parseSubjectDoc(d.id, d.data(), ownerUid))
      .sort((a, b) => a.subjectName.localeCompare(b.subjectName));

    const syllabuses = syllabusesSnap.docs
      .map((d) => parseSyllabusDoc(d.id, d.data(), ownerUid))
      .sort((a, b) => a.syllabusCode.localeCompare(b.syllabusCode));

    const topics = topicsSnap.docs
      .map((d) => parseTopicDoc(d.id, d.data(), ownerUid))
      .sort((a, b) => a.displayOrder - b.displayOrder || a.title.localeCompare(b.title));

    const userSubjects = userSubjectsSnap.docs
      .map((d) => parseUserSubjectDoc(d.id, d.data(), ownerUid))
      .sort((a, b) => a.subjectName.localeCompare(b.subjectName));

    return { subjects, syllabuses, topics, userSubjects };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'academic_workspace');
  }
}

export async function createSubjectRecord(
  userId: string,
  input: CreateSubjectInput,
  existingSubjects: Subject[],
): Promise<Subject> {
  const ownerUid = assertAuthenticatedOwner(userId);
  const validated = createSubjectInputSchema.parse(input);
  assertNoDuplicateSubject(validated, existingSubjects);

  const firestore = requireFirestore();
  const docId = buildSubjectDocId(
    ownerUid,
    validated.board,
    validated.qualification,
    validated.subjectCode,
  );
  const path = `subjects/${docId}`;
  const isSampleData = validated.sourceType === 'development_example';

  try {
    const batch = writeBatch(firestore);
    batch.set(doc(firestore, 'subjects', docId), {
      userId: ownerUid,
      board: validated.board,
      qualification: validated.qualification,
      subjectCode: validated.subjectCode,
      subjectName: validated.subjectName,
      sourceType: validated.sourceType,
      isSampleData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    const now = new Date().toISOString();
    return {
      id: docId,
      userId: ownerUid,
      board: validated.board,
      qualification: validated.qualification,
      subjectCode: validated.subjectCode,
      subjectName: validated.subjectName,
      sourceType: validated.sourceType,
      isSampleData,
      createdAt: now,
      updatedAt: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteSubjectRecord(
  userId: string,
  subjectId: string,
  state: AcademicWorkspaceState,
): Promise<void> {
  const ownerUid = assertAuthenticatedOwner(userId);
  const firestore = requireFirestore();
  const path = `subjects/${subjectId}`;

  try {
    const batch = writeBatch(firestore);
    for (const enrollment of state.userSubjects) {
      if (enrollment.subjectId === subjectId && enrollment.userId === ownerUid) {
        batch.delete(doc(firestore, 'user_subjects', enrollment.id));
      }
    }
    for (const topic of state.topics) {
      if (topic.subjectId === subjectId && topic.userId === ownerUid) {
        batch.delete(doc(firestore, 'topics', topic.id));
      }
    }
    for (const syllabus of state.syllabuses) {
      if (syllabus.subjectId === subjectId && syllabus.userId === ownerUid) {
        batch.delete(doc(firestore, 'syllabuses', syllabus.id));
      }
    }
    batch.delete(doc(firestore, 'subjects', subjectId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createSyllabusRecord(
  userId: string,
  input: CreateSyllabusInput,
  subjects: Subject[],
  existingSyllabuses: Syllabus[],
): Promise<Syllabus> {
  const ownerUid = assertAuthenticatedOwner(userId);
  const validated = createSyllabusInputSchema.parse(input);
  const subject = subjects.find((s) => s.id === validated.subjectId);

  assertValidSyllabusForSubject(
    {
      userId: ownerUid,
      subjectId: validated.subjectId,
      board: validated.board,
      qualification: validated.qualification,
      syllabusCode: validated.syllabusCode,
      syllabusVersion: validated.syllabusVersion,
    },
    subject,
    existingSyllabuses,
  );

  const firestore = requireFirestore();
  const docId = buildSyllabusDocId(
    ownerUid,
    validated.subjectId,
    validated.syllabusCode,
    validated.syllabusVersion,
  );
  const path = `syllabuses/${docId}`;
  const isSampleData = validated.sourceType === 'development_example';

  const payload: Record<string, unknown> = {
    userId: ownerUid,
    subjectId: validated.subjectId,
    board: validated.board,
    qualification: validated.qualification,
    syllabusCode: validated.syllabusCode,
    syllabusVersion: validated.syllabusVersion,
    sourceType: validated.sourceType,
    isSampleData,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (validated.effectiveFrom) payload.effectiveFrom = validated.effectiveFrom;
  if (validated.effectiveTo) payload.effectiveTo = validated.effectiveTo;

  try {
    const batch = writeBatch(firestore);
    batch.set(doc(firestore, 'syllabuses', docId), payload);
    await batch.commit();

    const now = new Date().toISOString();
    return {
      id: docId,
      userId: ownerUid,
      subjectId: validated.subjectId,
      board: validated.board,
      qualification: validated.qualification,
      syllabusCode: validated.syllabusCode,
      syllabusVersion: validated.syllabusVersion,
      effectiveFrom: validated.effectiveFrom || undefined,
      effectiveTo: validated.effectiveTo || undefined,
      sourceType: validated.sourceType,
      isSampleData,
      createdAt: now,
      updatedAt: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteSyllabusRecord(
  userId: string,
  syllabusId: string,
  state: AcademicWorkspaceState,
): Promise<void> {
  const ownerUid = assertAuthenticatedOwner(userId);
  const firestore = requireFirestore();
  const path = `syllabuses/${syllabusId}`;

  try {
    const batch = writeBatch(firestore);
    for (const topic of state.topics) {
      if (topic.syllabusId === syllabusId && topic.userId === ownerUid) {
        batch.delete(doc(firestore, 'topics', topic.id));
      }
    }
    for (const enrollment of state.userSubjects) {
      if (enrollment.syllabusId === syllabusId && enrollment.userId === ownerUid) {
        batch.update(doc(firestore, 'user_subjects', enrollment.id), {
          syllabusId: deleteField(),
          syllabusCode: deleteField(),
          syllabusVersion: deleteField(),
          updatedAt: serverTimestamp(),
        });
      }
    }
    batch.delete(doc(firestore, 'syllabuses', syllabusId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createTopicRecord(
  userId: string,
  input: CreateTopicInput,
  subjects: Subject[],
  syllabuses: Syllabus[],
  existingTopics: Topic[],
): Promise<Topic> {
  const ownerUid = assertAuthenticatedOwner(userId);
  const validated = createTopicInputSchema.parse(input);
  const subject = subjects.find((s) => s.id === validated.subjectId);
  const syllabus = syllabuses.find((s) => s.id === validated.syllabusId);

  const depth = assertValidTopicHierarchy(
    {
      userId: ownerUid,
      subjectId: validated.subjectId,
      syllabusId: validated.syllabusId,
      parentTopicId: validated.parentTopicId,
    },
    subject,
    syllabus,
    existingTopics,
  );

  const firestore = requireFirestore();
  const docId = generateDocId(`top_${ownerUid.slice(0, 12)}`);
  const path = `topics/${docId}`;

  const payload: Record<string, unknown> = {
    userId: ownerUid,
    subjectId: validated.subjectId,
    syllabusId: validated.syllabusId,
    title: validated.title,
    displayOrder: validated.displayOrder,
    depth,
    isSampleData: validated.isSampleData,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (validated.parentTopicId) payload.parentTopicId = validated.parentTopicId;
  if (validated.description) payload.description = validated.description;

  try {
    const batch = writeBatch(firestore);
    batch.set(doc(firestore, 'topics', docId), payload);
    await batch.commit();

    const now = new Date().toISOString();
    return {
      id: docId,
      userId: ownerUid,
      subjectId: validated.subjectId,
      syllabusId: validated.syllabusId,
      parentTopicId: validated.parentTopicId,
      title: validated.title,
      description: validated.description || undefined,
      displayOrder: validated.displayOrder,
      depth,
      isSampleData: validated.isSampleData,
      createdAt: now,
      updatedAt: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTopicRecord(
  userId: string,
  topicId: string,
  patch: {
    title: string;
    description?: string;
    parentTopicId: string | null;
    displayOrder: number;
  },
  subjects: Subject[],
  syllabuses: Syllabus[],
  existingTopics: Topic[],
): Promise<void> {
  const ownerUid = assertAuthenticatedOwner(userId);
  const existing = existingTopics.find((t) => t.id === topicId);
  if (!existing) {
    throw new Error('Topic record not found.');
  }

  const subject = subjects.find((s) => s.id === existing.subjectId);
  const syllabus = syllabuses.find((s) => s.id === existing.syllabusId);
  const depth = assertValidTopicHierarchy(
    {
      id: topicId,
      userId: ownerUid,
      subjectId: existing.subjectId,
      syllabusId: existing.syllabusId,
      parentTopicId: patch.parentTopicId,
    },
    subject,
    syllabus,
    existingTopics,
  );

  const firestore = requireFirestore();
  const path = `topics/${topicId}`;

  try {
    const payload: Record<string, unknown> = {
      title: patch.title.trim(),
      displayOrder: patch.displayOrder,
      depth,
      updatedAt: serverTimestamp(),
      parentTopicId: patch.parentTopicId ? patch.parentTopicId : deleteField(),
      description: patch.description?.trim() ? patch.description.trim() : deleteField(),
    };
    await updateDoc(doc(firestore, 'topics', topicId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTopicSubtree(
  userId: string,
  topicId: string,
  existingTopics: Topic[],
): Promise<void> {
  const ownerUid = assertAuthenticatedOwner(userId);
  const firestore = requireFirestore();
  const path = `topics/${topicId}`;

  const idsToDelete = new Set<string>([topicId]);
  let expanded = true;
  while (expanded) {
    expanded = false;
    for (const topic of existingTopics) {
      if (
        topic.userId === ownerUid &&
        topic.parentTopicId &&
        idsToDelete.has(topic.parentTopicId) &&
        !idsToDelete.has(topic.id)
      ) {
        idsToDelete.add(topic.id);
        expanded = true;
      }
    }
  }

  try {
    const batch = writeBatch(firestore);
    for (const id of idsToDelete) {
      batch.delete(doc(firestore, 'topics', id));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveUserSubjectEnrollments(
  userId: string,
  selections: UserSubjectSelection[],
  subjects: Subject[],
  syllabuses: Syllabus[],
  existingUserSubjects: UserSubject[],
): Promise<void> {
  const ownerUid = assertAuthenticatedOwner(userId);
  const firestore = requireFirestore();

  const seenSubjectIds = new Set<string>();
  const validatedSelections: UserSubjectSelection[] = [];
  for (const rawSelection of selections) {
    const selection = userSubjectSelectionSchema.parse(rawSelection);
    if (seenSubjectIds.has(selection.subjectId)) {
      throw new Error('Duplicate subject selection detected.');
    }
    seenSubjectIds.add(selection.subjectId);
    const subject = subjects.find((s) => s.id === selection.subjectId);
    const syllabus = selection.syllabusId
      ? syllabuses.find((sy) => sy.id === selection.syllabusId)
      : null;
    assertValidUserSubjectCombination(selection, subject, syllabus);
    validatedSelections.push(selection);
  }

  const existingByDocId = new Map(existingUserSubjects.map((us) => [us.id, us]));
  const keptDocIds = new Set<string>();

  try {
    const batch = writeBatch(firestore);

    for (const selection of validatedSelections) {
      const subject = subjects.find((s) => s.id === selection.subjectId)!;
      const syllabus = selection.syllabusId
        ? syllabuses.find((sy) => sy.id === selection.syllabusId)
        : undefined;
      const docId = buildUserSubjectDocId(ownerUid, subject.id);
      keptDocIds.add(docId);
      const ref = doc(firestore, 'user_subjects', docId);
      const existing = existingByDocId.get(docId);

      if (existing) {
        const updatePayload: Record<string, unknown> = {
          subjectCode: subject.subjectCode,
          subjectName: subject.subjectName,
          isSampleData: subject.isSampleData,
          updatedAt: serverTimestamp(),
          syllabusId: syllabus ? syllabus.id : deleteField(),
          syllabusCode: syllabus ? syllabus.syllabusCode : deleteField(),
          syllabusVersion: syllabus ? syllabus.syllabusVersion : deleteField(),
          examDate: selection.examDate?.trim() ? selection.examDate.trim() : deleteField(),
          examSession: selection.examSession ? selection.examSession : deleteField(),
        };
        batch.update(ref, updatePayload);
      } else {
        const createPayload: Record<string, unknown> = {
          userId: ownerUid,
          board: selection.board,
          qualification: selection.qualification,
          subjectId: subject.id,
          subjectCode: subject.subjectCode,
          subjectName: subject.subjectName,
          isSampleData: subject.isSampleData,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (syllabus) {
          createPayload.syllabusId = syllabus.id;
          createPayload.syllabusCode = syllabus.syllabusCode;
          createPayload.syllabusVersion = syllabus.syllabusVersion;
        }
        if (selection.examDate?.trim()) {
          createPayload.examDate = selection.examDate.trim();
        }
        if (selection.examSession) {
          createPayload.examSession = selection.examSession;
        }
        batch.set(ref, createPayload);
      }
    }

    for (const existing of existingUserSubjects) {
      if (!keptDocIds.has(existing.id)) {
        batch.delete(doc(firestore, 'user_subjects', existing.id));
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'user_subjects');
  }
}

export async function removeUserSubjectRecord(
  userId: string,
  userSubjectId: string,
): Promise<void> {
  assertAuthenticatedOwner(userId);
  const firestore = requireFirestore();
  try {
    await deleteDoc(doc(firestore, 'user_subjects', userSubjectId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `user_subjects/${userSubjectId}`);
  }
}

export async function importAuthorisedMetadataBundle(
  userId: string,
  rawBundle: unknown,
  existingSubjects: Subject[],
  existingSyllabuses: Syllabus[],
): Promise<{ subjectsCreated: number; syllabusesCreated: number; topicsCreated: number }> {
  const ownerUid = assertAuthenticatedOwner(userId);
  const bundle: AuthorisedMetadataBundle = authorisedMetadataBundleSchema.parse(rawBundle);
  const firestore = requireFirestore();

  const existingSubjectById = new Map(existingSubjects.map((s) => [s.id, s]));
  const existingSyllabusById = new Map(existingSyllabuses.map((s) => [s.id, s]));

  const batch = writeBatch(firestore);
  let subjectsCreated = 0;
  let syllabusesCreated = 0;
  let topicsCreated = 0;

  for (const subjectItem of bundle.subjects) {
    const subjectId = buildSubjectDocId(
      ownerUid,
      subjectItem.board,
      subjectItem.qualification,
      subjectItem.subjectCode,
    );

    if (!existingSubjectById.has(subjectId)) {
      batch.set(doc(firestore, 'subjects', subjectId), {
        userId: ownerUid,
        board: subjectItem.board,
        qualification: subjectItem.qualification,
        subjectCode: subjectItem.subjectCode,
        subjectName: subjectItem.subjectName,
        sourceType: bundle.sourceLabel,
        isSampleData: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      subjectsCreated += 1;
    }

    for (const sylItem of subjectItem.syllabuses) {
      const syllabusId = buildSyllabusDocId(
        ownerUid,
        subjectId,
        sylItem.syllabusCode,
        sylItem.syllabusVersion,
      );

      if (!existingSyllabusById.has(syllabusId)) {
        const sylPayload: Record<string, unknown> = {
          userId: ownerUid,
          subjectId,
          board: subjectItem.board,
          qualification: subjectItem.qualification,
          syllabusCode: sylItem.syllabusCode,
          syllabusVersion: sylItem.syllabusVersion,
          sourceType: bundle.sourceLabel,
          isSampleData: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (sylItem.effectiveFrom) sylPayload.effectiveFrom = sylItem.effectiveFrom;
        if (sylItem.effectiveTo) sylPayload.effectiveTo = sylItem.effectiveTo;
        batch.set(doc(firestore, 'syllabuses', syllabusId), sylPayload);
        syllabusesCreated += 1;
      }

      const topicIdByKey = new Map<string, string>();
      const topicDepthByKey = new Map<string, number>();

      for (const topicItem of sylItem.topics) {
        const topicId =
          `top_${ownerUid.slice(0, 16)}_${syllabusId.slice(0, 24)}_${topicItem.key}`.slice(0, 128);
        topicIdByKey.set(topicItem.key, topicId);
      }

      // Write roots first, then children cleanly in topological passes
      const remaining = [...sylItem.topics];
      let pass = 0;
      while (remaining.length > 0 && pass <= 6) {
        const nextRemaining: typeof remaining = [];
        for (const topicItem of remaining) {
          if (!topicItem.parentKey) {
            topicDepthByKey.set(topicItem.key, 0);
            const topicId = topicIdByKey.get(topicItem.key)!;
            const payload: Record<string, unknown> = {
              userId: ownerUid,
              subjectId,
              syllabusId,
              title: topicItem.title,
              displayOrder: topicItem.displayOrder ?? 0,
              depth: 0,
              isSampleData: false,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            };
            if (topicItem.description) payload.description = topicItem.description;
            batch.set(doc(firestore, 'topics', topicId), payload);
            topicsCreated += 1;
          } else {
            const parentDepth = topicDepthByKey.get(topicItem.parentKey);
            const parentTopicId = topicIdByKey.get(topicItem.parentKey);
            if (parentDepth === undefined || !parentTopicId) {
              nextRemaining.push(topicItem);
            } else {
              const depth = Math.min(parentDepth + 1, 5);
              topicDepthByKey.set(topicItem.key, depth);
              const topicId = topicIdByKey.get(topicItem.key)!;
              const payload: Record<string, unknown> = {
                userId: ownerUid,
                subjectId,
                syllabusId,
                parentTopicId,
                title: topicItem.title,
                displayOrder: topicItem.displayOrder ?? 0,
                depth,
                isSampleData: false,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              };
              if (topicItem.description) payload.description = topicItem.description;
              batch.set(doc(firestore, 'topics', topicId), payload);
              topicsCreated += 1;
            }
          }
        }
        remaining.splice(0, remaining.length, ...nextRemaining);
        pass += 1;
      }

      if (remaining.length > 0) {
        throw new Error(
          `One or more imported topics reference an unknown or cyclic parentKey (${remaining[0]?.key}).`,
        );
      }
    }
  }

  try {
    await batch.commit();
    return { subjectsCreated, syllabusesCreated, topicsCreated };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'subjects');
  }
}

export async function loadDevelopmentExampleRecords(
  userId: string,
  qualification: Qualification,
  existingSubjects: Subject[],
  existingSyllabuses: Syllabus[],
): Promise<Subject[]> {
  const ownerUid = assertAuthenticatedOwner(userId);
  const firestore = requireFirestore();
  const seeds = DEVELOPMENT_EXAMPLE_SEEDS[qualification];
  const board = 'Cambridge International' as const;

  const existingSubjectIds = new Set(existingSubjects.map((s) => s.id));
  const existingSyllabusIds = new Set(existingSyllabuses.map((s) => s.id));

  const batch = writeBatch(firestore);
  const createdSubjects: Subject[] = [];
  const now = new Date().toISOString();

  for (const seed of seeds) {
    const subjectId = buildSubjectDocId(ownerUid, board, qualification, seed.subjectCode);
    if (!existingSubjectIds.has(subjectId)) {
      batch.set(doc(firestore, 'subjects', subjectId), {
        userId: ownerUid,
        board,
        qualification,
        subjectCode: seed.subjectCode,
        subjectName: seed.subjectName,
        sourceType: 'development_example',
        isSampleData: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      createdSubjects.push({
        id: subjectId,
        userId: ownerUid,
        board,
        qualification,
        subjectCode: seed.subjectCode,
        subjectName: seed.subjectName,
        sourceType: 'development_example',
        isSampleData: true,
        createdAt: now,
        updatedAt: now,
      });
    }

    const syllabusId = buildSyllabusDocId(
      ownerUid,
      subjectId,
      seed.syllabusCode,
      seed.syllabusVersion,
    );
    if (!existingSyllabusIds.has(syllabusId)) {
      batch.set(doc(firestore, 'syllabuses', syllabusId), {
        userId: ownerUid,
        subjectId,
        board,
        qualification,
        syllabusCode: seed.syllabusCode,
        syllabusVersion: seed.syllabusVersion,
        sourceType: 'development_example',
        isSampleData: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const idByKey = new Map<string, string>();
      for (const topicSeed of seed.topics) {
        idByKey.set(
          topicSeed.key,
          `top_ex_${ownerUid.slice(0, 12)}_${seed.subjectCode.toLowerCase()}_${topicSeed.key}`.slice(
            0,
            128,
          ),
        );
      }

      for (const topicSeed of seed.topics) {
        const topicId = idByKey.get(topicSeed.key)!;
        const parentTopicId = topicSeed.parentKey ? idByKey.get(topicSeed.parentKey) : undefined;
        const payload: Record<string, unknown> = {
          userId: ownerUid,
          subjectId,
          syllabusId,
          title: topicSeed.title,
          description: topicSeed.description,
          displayOrder: topicSeed.displayOrder,
          depth: parentTopicId ? 1 : 0,
          isSampleData: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (parentTopicId) payload.parentTopicId = parentTopicId;
        batch.set(doc(firestore, 'topics', topicId), payload);
      }
    }
  }

  try {
    await batch.commit();
    return createdSubjects;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'subjects');
  }
}

export async function clearDevelopmentExampleRecords(
  userId: string,
  state: AcademicWorkspaceState,
): Promise<void> {
  const ownerUid = assertAuthenticatedOwner(userId);
  const firestore = requireFirestore();

  try {
    const batch = writeBatch(firestore);
    for (const item of state.userSubjects) {
      if (item.isSampleData && item.userId === ownerUid) {
        batch.delete(doc(firestore, 'user_subjects', item.id));
      }
    }
    for (const item of state.topics) {
      if (item.isSampleData && item.userId === ownerUid) {
        batch.delete(doc(firestore, 'topics', item.id));
      }
    }
    for (const item of state.syllabuses) {
      if (item.isSampleData && item.userId === ownerUid) {
        batch.delete(doc(firestore, 'syllabuses', item.id));
      }
    }
    for (const item of state.subjects) {
      if (item.isSampleData && item.userId === ownerUid) {
        batch.delete(doc(firestore, 'subjects', item.id));
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'subjects');
  }
}

function getOnboardingDraftStorageKey(userId: string): string {
  return `paperpilot.onboardingDraft.${userId}`;
}

export function loadOnboardingDraft(userId: string): OnboardingDraft | null {
  try {
    const raw = window.localStorage.getItem(getOnboardingDraftStorageKey(userId));
    if (!raw) return null;
    const parsed = onboardingDraftSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function saveOnboardingDraft(userId: string, draft: OnboardingDraft): void {
  try {
    const validated = onboardingDraftSchema.parse(draft);
    window.localStorage.setItem(getOnboardingDraftStorageKey(userId), JSON.stringify(validated));
  } catch {
    // Ignore storage quota issues safely
  }
}

export function clearOnboardingDraft(userId: string): void {
  try {
    window.localStorage.removeItem(getOnboardingDraftStorageKey(userId));
  } catch {
    // Ignore storage access issues safely
  }
}
