import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import {
  assertValidResourceRelations,
  authorisedResourceBundleSchema,
  buildResourceActivityDocId,
  buildResourceBookmarkDocId,
  buildResourceCollectionItemDocId,
  buildSubjectDocId,
  buildSyllabusDocId,
  createResourceCollectionInputSchema,
  createResourceInputSchema,
  DEVELOPMENT_EXAMPLE_SEEDS,
  ORIGINAL_SAMPLE_RESOURCES,
  resourceActivitySchema,
  resourceBookmarkSchema,
  resourceCollectionItemSchema,
  resourceCollectionSchema,
  resourceSchema,
  type CreateResourceCollectionInput,
  type CreateResourceInput,
  type Resource,
  type ResourceActivity,
  type ResourceBookmark,
  type ResourceCollection,
  type ResourceCollectionItem,
  type Subject,
  type Syllabus,
} from '@paperpilot/shared';
import { handleFirestoreError, OperationType, requireFirestore } from './firebase';
import { deleteStudentPdfFile, listStoredResourceIds, saveStudentPdfFile } from './localFileStore';
import { assertAuthenticatedOwner } from './profiles';

export interface ResourceLibraryState {
  resources: Resource[];
  bookmarks: ResourceBookmark[];
  collections: ResourceCollection[];
  collectionItems: ResourceCollectionItem[];
  activities: ResourceActivity[];
  attemptedPaperCounts: Record<string, number>;
  localStoredResourceIds: string[];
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

function parseResourceDoc(id: string, raw: DocumentData, expectedUid: string): Resource {
  return resourceSchema.parse({
    id,
    userId: typeof raw.userId === 'string' ? raw.userId : expectedUid,
    subjectId: raw.subjectId,
    subjectCode: raw.subjectCode,
    subjectName: raw.subjectName,
    syllabusId: typeof raw.syllabusId === 'string' ? raw.syllabusId : null,
    syllabusCode: typeof raw.syllabusCode === 'string' ? raw.syllabusCode : undefined,
    resourceType: raw.resourceType,
    title: raw.title,
    paperCode: typeof raw.paperCode === 'string' ? raw.paperCode : undefined,
    description: typeof raw.description === 'string' ? raw.description : undefined,
    year: typeof raw.year === 'number' ? raw.year : undefined,
    session: typeof raw.session === 'string' ? raw.session : undefined,
    variant: typeof raw.variant === 'string' ? raw.variant : undefined,
    component: typeof raw.component === 'string' ? raw.component : undefined,
    storageKind: raw.storageKind,
    externalUrl: typeof raw.externalUrl === 'string' ? raw.externalUrl : undefined,
    fileName: typeof raw.fileName === 'string' ? raw.fileName : undefined,
    mimeType: typeof raw.mimeType === 'string' ? raw.mimeType : undefined,
    fileSizeBytes: typeof raw.fileSizeBytes === 'number' ? raw.fileSizeBytes : undefined,
    sourceType: raw.sourceType,
    authorisationStatus: raw.authorisationStatus,
    availabilityStatus: raw.availabilityStatus,
    isSampleData: Boolean(raw.isSampleData),
    createdAt: formatTimestamp(raw.createdAt),
    updatedAt: formatTimestamp(raw.updatedAt ?? raw.createdAt),
  });
}

function parseBookmarkDoc(id: string, raw: DocumentData, expectedUid: string): ResourceBookmark {
  return resourceBookmarkSchema.parse({
    id,
    userId: typeof raw.userId === 'string' ? raw.userId : expectedUid,
    resourceId: raw.resourceId,
    createdAt: formatTimestamp(raw.createdAt),
  });
}

function parseCollectionDoc(
  id: string,
  raw: DocumentData,
  expectedUid: string,
): ResourceCollection {
  return resourceCollectionSchema.parse({
    id,
    userId: typeof raw.userId === 'string' ? raw.userId : expectedUid,
    name: raw.name,
    description: typeof raw.description === 'string' ? raw.description : undefined,
    createdAt: formatTimestamp(raw.createdAt),
    updatedAt: formatTimestamp(raw.updatedAt ?? raw.createdAt),
  });
}

function parseCollectionItemDoc(
  id: string,
  raw: DocumentData,
  expectedUid: string,
): ResourceCollectionItem {
  return resourceCollectionItemSchema.parse({
    id,
    userId: typeof raw.userId === 'string' ? raw.userId : expectedUid,
    collectionId: raw.collectionId,
    resourceId: raw.resourceId,
    createdAt: formatTimestamp(raw.createdAt),
  });
}

function parseActivityDoc(id: string, raw: DocumentData, expectedUid: string): ResourceActivity {
  return resourceActivitySchema.parse({
    id,
    userId: typeof raw.userId === 'string' ? raw.userId : expectedUid,
    resourceId: raw.resourceId,
    lastAccessedAt: formatTimestamp(raw.lastAccessedAt),
    accessCount: typeof raw.accessCount === 'number' ? raw.accessCount : 1,
  });
}

export async function fetchResourceLibrary(userId: string): Promise<ResourceLibraryState> {
  const ownerUid = assertAuthenticatedOwner(userId);
  const firestore = requireFirestore();

  try {
    const [
      resourcesSnap,
      bookmarksSnap,
      collectionsSnap,
      collectionItemsSnap,
      activitiesSnap,
      attemptsSnap,
      localStoredSet,
    ] = await Promise.all([
      getDocs(
        query(collection(firestore, 'resources'), where('userId', '==', ownerUid), limit(250)),
      ),
      getDocs(
        query(
          collection(firestore, 'resource_bookmarks'),
          where('userId', '==', ownerUid),
          limit(250),
        ),
      ),
      getDocs(
        query(
          collection(firestore, 'resource_collections'),
          where('userId', '==', ownerUid),
          limit(50),
        ),
      ),
      getDocs(
        query(
          collection(firestore, 'resource_collection_items'),
          where('userId', '==', ownerUid),
          limit(300),
        ),
      ),
      getDocs(
        query(
          collection(firestore, 'resource_activity'),
          where('userId', '==', ownerUid),
          limit(100),
        ),
      ),
      getDocs(
        query(collection(firestore, 'attempts'), where('userId', '==', ownerUid), limit(200)),
      ),
      listStoredResourceIds(ownerUid),
    ]);

    const resources = resourcesSnap.docs
      .map((d) => parseResourceDoc(d.id, d.data(), ownerUid))
      .sort((a, b) => (b.year ?? 0) - (a.year ?? 0) || a.title.localeCompare(b.title));

    const bookmarks = bookmarksSnap.docs.map((d) => parseBookmarkDoc(d.id, d.data(), ownerUid));
    const collections = collectionsSnap.docs
      .map((d) => parseCollectionDoc(d.id, d.data(), ownerUid))
      .sort((a, b) => a.name.localeCompare(b.name));
    const collectionItems = collectionItemsSnap.docs.map((d) =>
      parseCollectionItemDoc(d.id, d.data(), ownerUid),
    );
    const activities = activitiesSnap.docs
      .map((d) => parseActivityDoc(d.id, d.data(), ownerUid))
      .sort((a, b) => b.lastAccessedAt.localeCompare(a.lastAccessedAt));

    const attemptedPaperCounts: Record<string, number> = {};
    for (const docSnap of attemptsSnap.docs) {
      const data = docSnap.data();
      if (typeof data.paperId === 'string' && data.paperId) {
        attemptedPaperCounts[data.paperId] = (attemptedPaperCounts[data.paperId] ?? 0) + 1;
      }
    }

    return {
      resources,
      bookmarks,
      collections,
      collectionItems,
      activities,
      attemptedPaperCounts,
      localStoredResourceIds: Array.from(localStoredSet),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'resources_library');
  }
}

export async function createResourceRecord(
  userId: string,
  input: CreateResourceInput,
  subjects: Subject[],
  syllabuses: Syllabus[],
  localFile?: File | null,
): Promise<Resource> {
  const ownerUid = assertAuthenticatedOwner(userId);
  const validated = createResourceInputSchema.parse(input);
  const subject = subjects.find((s) => s.id === validated.subjectId);
  const syllabus = validated.syllabusId
    ? syllabuses.find((s) => s.id === validated.syllabusId)
    : null;

  assertValidResourceRelations(
    {
      userId: ownerUid,
      subjectId: validated.subjectId,
      syllabusId: validated.syllabusId,
      storageKind: validated.storageKind,
      externalUrl: validated.externalUrl,
      fileName: validated.fileName,
      fileSizeBytes: validated.fileSizeBytes,
    },
    subject,
    syllabus,
  );

  if (!subject) {
    throw new Error('Selected subject was not found.');
  }

  const docId = generateDocId('res');
  if (validated.storageKind === 'student_file' && localFile) {
    await saveStudentPdfFile(ownerUid, docId, localFile);
  }

  const firestore = requireFirestore();
  const payload: Record<string, unknown> = {
    userId: ownerUid,
    subjectId: subject.id,
    subjectCode: subject.subjectCode,
    subjectName: subject.subjectName,
    resourceType: validated.resourceType,
    title: validated.title,
    storageKind: validated.storageKind,
    sourceType: validated.sourceType,
    authorisationStatus: validated.authorisationStatus,
    availabilityStatus: validated.availabilityStatus,
    isSampleData: validated.isSampleData,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (syllabus) {
    payload.syllabusId = syllabus.id;
    payload.syllabusCode = syllabus.syllabusCode;
  }
  if (validated.paperCode?.trim()) payload.paperCode = validated.paperCode.trim();
  if (validated.description?.trim()) payload.description = validated.description.trim();
  if (typeof validated.year === 'number') payload.year = validated.year;
  if (validated.session) payload.session = validated.session;
  if (validated.variant?.trim()) payload.variant = validated.variant.trim();
  if (validated.component?.trim()) payload.component = validated.component.trim();
  if (validated.storageKind === 'external_link' && validated.externalUrl) {
    payload.externalUrl = validated.externalUrl.trim();
  }
  if (validated.storageKind === 'student_file') {
    if (validated.fileName) payload.fileName = validated.fileName.trim();
    if (validated.mimeType) payload.mimeType = validated.mimeType.trim();
    if (validated.fileSizeBytes) payload.fileSizeBytes = validated.fileSizeBytes;
  }

  try {
    await setDoc(doc(firestore, 'resources', docId), payload);
    const nowIso = new Date().toISOString();
    return resourceSchema.parse({
      id: docId,
      userId: ownerUid,
      subjectId: subject.id,
      subjectCode: subject.subjectCode,
      subjectName: subject.subjectName,
      syllabusId: syllabus?.id ?? null,
      syllabusCode: syllabus?.syllabusCode,
      resourceType: validated.resourceType,
      title: validated.title,
      paperCode: validated.paperCode?.trim() || undefined,
      description: validated.description?.trim() || undefined,
      year: validated.year,
      session: validated.session,
      variant: validated.variant?.trim() || undefined,
      component: validated.component?.trim() || undefined,
      storageKind: validated.storageKind,
      externalUrl: validated.storageKind === 'external_link' ? validated.externalUrl : undefined,
      fileName: validated.storageKind === 'student_file' ? validated.fileName : undefined,
      mimeType: validated.storageKind === 'student_file' ? validated.mimeType : undefined,
      fileSizeBytes: validated.storageKind === 'student_file' ? validated.fileSizeBytes : undefined,
      sourceType: validated.sourceType,
      authorisationStatus: validated.authorisationStatus,
      availabilityStatus: validated.availabilityStatus,
      isSampleData: validated.isSampleData,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  } catch (error) {
    if (validated.storageKind === 'student_file' && localFile) {
      await deleteStudentPdfFile(ownerUid, docId);
    }
    handleFirestoreError(error, OperationType.CREATE, `resources/${docId}`);
  }
}

export async function attachLocalPdfToResource(
  userId: string,
  resource: Resource,
  file: File,
): Promise<void> {
  const ownerUid = assertAuthenticatedOwner(userId);
  if (resource.userId !== ownerUid) {
    throw new Error('Cannot attach a file to another student account.');
  }

  await saveStudentPdfFile(ownerUid, resource.id, file);
  const firestore = requireFirestore();
  try {
    await updateDoc(doc(firestore, 'resources', resource.id), {
      storageKind: 'student_file',
      fileName: file.name,
      mimeType: file.type || 'application/pdf',
      fileSizeBytes: file.size,
      availabilityStatus: 'local_device_only',
      authorisationStatus: 'student_owned',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `resources/${resource.id}`);
  }
}

export async function deleteResourceRecord(
  userId: string,
  resourceId: string,
  state: ResourceLibraryState,
): Promise<void> {
  const ownerUid = assertAuthenticatedOwner(userId);
  const firestore = requireFirestore();

  try {
    const batch = writeBatch(firestore);
    batch.delete(doc(firestore, 'resources', resourceId));

    for (const bm of state.bookmarks) {
      if (bm.resourceId === resourceId) {
        batch.delete(doc(firestore, 'resource_bookmarks', bm.id));
      }
    }
    for (const ci of state.collectionItems) {
      if (ci.resourceId === resourceId) {
        batch.delete(doc(firestore, 'resource_collection_items', ci.id));
      }
    }
    for (const act of state.activities) {
      if (act.resourceId === resourceId) {
        batch.delete(doc(firestore, 'resource_activity', act.id));
      }
    }

    await batch.commit();
    await deleteStudentPdfFile(ownerUid, resourceId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `resources/${resourceId}`);
  }
}

export async function toggleResourceBookmark(
  userId: string,
  resourceId: string,
  existingBookmark: ResourceBookmark | undefined,
): Promise<void> {
  const ownerUid = assertAuthenticatedOwner(userId);
  const firestore = requireFirestore();
  const bookmarkId = existingBookmark?.id ?? buildResourceBookmarkDocId(ownerUid, resourceId);

  try {
    if (existingBookmark) {
      await deleteDoc(doc(firestore, 'resource_bookmarks', bookmarkId));
    } else {
      await setDoc(doc(firestore, 'resource_bookmarks', bookmarkId), {
        userId: ownerUid,
        resourceId,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      existingBookmark ? OperationType.DELETE : OperationType.CREATE,
      `resource_bookmarks/${bookmarkId}`,
    );
  }
}

export async function recordResourceAccess(
  userId: string,
  resourceId: string,
  existingActivity: ResourceActivity | undefined,
): Promise<void> {
  const ownerUid = assertAuthenticatedOwner(userId);
  const firestore = requireFirestore();
  const activityId = existingActivity?.id ?? buildResourceActivityDocId(ownerUid, resourceId);

  try {
    if (existingActivity) {
      await updateDoc(doc(firestore, 'resource_activity', activityId), {
        lastAccessedAt: serverTimestamp(),
        accessCount: increment(1),
      });
    } else {
      await setDoc(doc(firestore, 'resource_activity', activityId), {
        userId: ownerUid,
        resourceId,
        lastAccessedAt: serverTimestamp(),
        accessCount: 1,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `resource_activity/${activityId}`);
  }
}

export async function createResourceCollection(
  userId: string,
  input: CreateResourceCollectionInput,
): Promise<ResourceCollection> {
  const ownerUid = assertAuthenticatedOwner(userId);
  const validated = createResourceCollectionInputSchema.parse(input);
  const firestore = requireFirestore();
  const docId = generateDocId('col');

  const payload: Record<string, unknown> = {
    userId: ownerUid,
    name: validated.name,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (validated.description?.trim()) {
    payload.description = validated.description.trim();
  }

  try {
    await setDoc(doc(firestore, 'resource_collections', docId), payload);
    const nowIso = new Date().toISOString();
    return resourceCollectionSchema.parse({
      id: docId,
      userId: ownerUid,
      name: validated.name,
      description: validated.description?.trim() || undefined,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `resource_collections/${docId}`);
  }
}

export async function deleteResourceCollection(
  userId: string,
  collectionId: string,
  collectionItems: ResourceCollectionItem[],
): Promise<void> {
  assertAuthenticatedOwner(userId);
  const firestore = requireFirestore();

  try {
    const batch = writeBatch(firestore);
    batch.delete(doc(firestore, 'resource_collections', collectionId));
    for (const item of collectionItems) {
      if (item.collectionId === collectionId) {
        batch.delete(doc(firestore, 'resource_collection_items', item.id));
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `resource_collections/${collectionId}`);
  }
}

export async function setResourceInCollection(
  userId: string,
  collectionId: string,
  resourceId: string,
  include: boolean,
): Promise<void> {
  const ownerUid = assertAuthenticatedOwner(userId);
  const firestore = requireFirestore();
  const itemId = buildResourceCollectionItemDocId(collectionId, resourceId);

  try {
    if (include) {
      await setDoc(doc(firestore, 'resource_collection_items', itemId), {
        userId: ownerUid,
        collectionId,
        resourceId,
        createdAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(doc(firestore, 'resource_collection_items', itemId));
    }
  } catch (error) {
    handleFirestoreError(
      error,
      include ? OperationType.CREATE : OperationType.DELETE,
      `resource_collection_items/${itemId}`,
    );
  }
}

export async function importAuthorisedResourceBundle(
  userId: string,
  rawBundle: unknown,
  subjects: Subject[],
  syllabuses: Syllabus[],
): Promise<{ resourcesCreated: number }> {
  const ownerUid = assertAuthenticatedOwner(userId);
  const parsed = authorisedResourceBundleSchema.parse(rawBundle);
  const firestore = requireFirestore();

  try {
    const batch = writeBatch(firestore);
    let resourcesCreated = 0;

    for (const item of parsed.resources) {
      const subject = subjects.find(
        (s) =>
          s.qualification === item.qualification &&
          s.subjectCode.trim().toLowerCase() === item.subjectCode.trim().toLowerCase(),
      );
      if (!subject) {
        throw new Error(
          `Subject "${item.subjectCode}" (${item.qualification}) is not configured in your workspace. Add the subject first in Settings before importing its resources.`,
        );
      }

      const syllabus = item.syllabusCode
        ? syllabuses.find(
            (sy) =>
              sy.subjectId === subject.id &&
              sy.syllabusCode.trim().toLowerCase() === item.syllabusCode?.trim().toLowerCase(),
          )
        : undefined;

      const docId = generateDocId('res');
      const storageKind = item.externalUrl ? 'external_link' : 'metadata_only';
      const payload: Record<string, unknown> = {
        userId: ownerUid,
        subjectId: subject.id,
        subjectCode: subject.subjectCode,
        subjectName: subject.subjectName,
        resourceType: item.resourceType,
        title: item.title,
        storageKind,
        sourceType: item.sourceType,
        authorisationStatus: item.authorisationStatus,
        availabilityStatus: item.externalUrl ? 'available' : 'unavailable',
        isSampleData: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (syllabus) {
        payload.syllabusId = syllabus.id;
        payload.syllabusCode = syllabus.syllabusCode;
      }
      if (item.paperCode?.trim()) payload.paperCode = item.paperCode.trim();
      if (item.description?.trim()) payload.description = item.description.trim();
      if (typeof item.year === 'number') payload.year = item.year;
      if (item.session) payload.session = item.session;
      if (item.variant?.trim()) payload.variant = item.variant.trim();
      if (item.component?.trim()) payload.component = item.component.trim();
      if (item.externalUrl) payload.externalUrl = item.externalUrl;

      batch.set(doc(firestore, 'resources', docId), payload);
      resourcesCreated += 1;
    }

    await batch.commit();
    return { resourcesCreated };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'resources_import');
  }
}

export async function loadOriginalSampleResources(
  userId: string,
  subjects: Subject[],
  syllabuses: Syllabus[],
): Promise<{ resourcesCreated: number; subjectsCreated: number }> {
  const ownerUid = assertAuthenticatedOwner(userId);
  const firestore = requireFirestore();

  try {
    const batch = writeBatch(firestore);
    const subjectByCodeAndQual = new Map<string, Subject>();
    const syllabusBySubjectId = new Map<string, Syllabus>();

    for (const s of subjects) {
      subjectByCodeAndQual.set(`${s.qualification}:${s.subjectCode.toUpperCase()}`, s);
    }
    for (const sy of syllabuses) {
      if (!syllabusBySubjectId.has(sy.subjectId)) {
        syllabusBySubjectId.set(sy.subjectId, sy);
      }
    }

    let subjectsCreated = 0;
    let resourcesCreated = 0;

    for (const sample of ORIGINAL_SAMPLE_RESOURCES) {
      const lookupKey = `${sample.qualification}:${sample.subjectCode.toUpperCase()}`;
      let targetSubject = subjectByCodeAndQual.get(lookupKey);
      let targetSyllabus = targetSubject ? syllabusBySubjectId.get(targetSubject.id) : undefined;

      if (!targetSubject) {
        const seedDef = DEVELOPMENT_EXAMPLE_SEEDS[sample.qualification].find(
          (item) => item.subjectCode.toUpperCase() === sample.subjectCode.toUpperCase(),
        );
        if (!seedDef) continue;

        const subjectId = buildSubjectDocId(
          ownerUid,
          'Cambridge International',
          sample.qualification,
          seedDef.subjectCode,
        );
        const syllabusId = buildSyllabusDocId(
          ownerUid,
          subjectId,
          seedDef.syllabusCode,
          seedDef.syllabusVersion,
        );

        batch.set(doc(firestore, 'subjects', subjectId), {
          userId: ownerUid,
          board: 'Cambridge International',
          qualification: sample.qualification,
          subjectCode: seedDef.subjectCode,
          subjectName: seedDef.subjectName,
          sourceType: 'development_example',
          isSampleData: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        batch.set(doc(firestore, 'syllabuses', syllabusId), {
          userId: ownerUid,
          subjectId,
          board: 'Cambridge International',
          qualification: sample.qualification,
          syllabusCode: seedDef.syllabusCode,
          syllabusVersion: seedDef.syllabusVersion,
          sourceType: 'development_example',
          isSampleData: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        const nowIso = new Date().toISOString();
        targetSubject = {
          id: subjectId,
          userId: ownerUid,
          board: 'Cambridge International',
          qualification: sample.qualification,
          subjectCode: seedDef.subjectCode,
          subjectName: seedDef.subjectName,
          sourceType: 'development_example',
          isSampleData: true,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        targetSyllabus = {
          id: syllabusId,
          userId: ownerUid,
          subjectId,
          board: 'Cambridge International',
          qualification: sample.qualification,
          syllabusCode: seedDef.syllabusCode,
          syllabusVersion: seedDef.syllabusVersion,
          sourceType: 'development_example',
          isSampleData: true,
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        subjectByCodeAndQual.set(lookupKey, targetSubject);
        syllabusBySubjectId.set(subjectId, targetSyllabus);
        subjectsCreated += 1;
      }

      const resId = `res_sample_${ownerUid.slice(0, 20)}_${sample.key}`.slice(0, 128);
      const payload: Record<string, unknown> = {
        userId: ownerUid,
        subjectId: targetSubject.id,
        subjectCode: targetSubject.subjectCode,
        subjectName: targetSubject.subjectName,
        resourceType: sample.resourceType,
        title: sample.title,
        paperCode: sample.paperCode,
        description: sample.description,
        year: sample.year,
        session: sample.session,
        variant: sample.variant,
        component: sample.component,
        storageKind: sample.storageKind,
        sourceType: sample.sourceType,
        authorisationStatus: sample.authorisationStatus,
        availabilityStatus: sample.availabilityStatus,
        isSampleData: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (targetSyllabus) {
        payload.syllabusId = targetSyllabus.id;
        payload.syllabusCode = targetSyllabus.syllabusCode;
      }

      batch.set(doc(firestore, 'resources', resId), payload);
      resourcesCreated += 1;
    }

    await batch.commit();
    return { resourcesCreated, subjectsCreated };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'resources_sample');
  }
}

export async function clearOriginalSampleResources(
  userId: string,
  state: ResourceLibraryState,
): Promise<void> {
  const ownerUid = assertAuthenticatedOwner(userId);
  const firestore = requireFirestore();
  const sampleIds = new Set(state.resources.filter((r) => r.isSampleData).map((r) => r.id));
  if (sampleIds.size === 0) return;

  try {
    const batch = writeBatch(firestore);
    for (const id of sampleIds) {
      batch.delete(doc(firestore, 'resources', id));
    }
    for (const bm of state.bookmarks) {
      if (sampleIds.has(bm.resourceId)) {
        batch.delete(doc(firestore, 'resource_bookmarks', bm.id));
      }
    }
    for (const ci of state.collectionItems) {
      if (sampleIds.has(ci.resourceId)) {
        batch.delete(doc(firestore, 'resource_collection_items', ci.id));
      }
    }
    for (const act of state.activities) {
      if (sampleIds.has(act.resourceId)) {
        batch.delete(doc(firestore, 'resource_activity', act.id));
      }
    }
    await batch.commit();

    for (const id of sampleIds) {
      await deleteStudentPdfFile(ownerUid, id);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'resources_sample');
  }
}
