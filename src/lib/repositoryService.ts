import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  documentId,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type QueryConstraint,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import {
  assertValidRepositoryRelations,
  buildCatalogueSubjectDocId,
  buildCatalogueSyllabusDocId,
  buildExamSessionCode,
  buildExamSessionDocId,
  buildPaperComponentDocId,
  buildQualificationDocId,
  buildRepositoryResourceDocId,
  buildRepositorySearchTokens,
  buildResourceSourceDocId,
  CAMBRIDGE_EXAM_YEARS,
  CAMBRIDGE_QUALIFICATION_SEEDS,
  CAMBRIDGE_SESSIONS_PER_QUALIFICATION,
  CAMBRIDGE_SOURCE_SEEDS,
  CAMBRIDGE_SUBJECT_SEEDS,
  createCatalogueQualificationSchema,
  createCatalogueSubjectSchema,
  createCatalogueSyllabusSchema,
  createExamSessionSchema,
  createPaperComponentSchema,
  createRepositoryResourceSchema,
  createResourceSourceSchema,
  getSourceAdapter,
  type AdminDocument,
  type CatalogueQualification,
  type CatalogueQualificationDocument,
  type CatalogueSubject,
  type CatalogueSubjectDocument,
  type CatalogueSyllabus,
  type CatalogueSyllabusDocument,
  type CreateCatalogueQualificationInput,
  type CreateCatalogueSubjectInput,
  type CreateCatalogueSyllabusInput,
  type CreateExamSessionInput,
  type CreatePaperComponentInput,
  type CreateRepositoryResourceInput,
  type CreateResourceSourceInput,
  type ExamSessionRecord,
  type ExamSessionDocument,
  type PaperComponent,
  type PaperComponentDocument,
  type Qualification,
  type RepositoryFilterParams,
  type RepositoryResource,
  type RepositoryResourceDocument,
  type ResourceSource,
  type ResourceSourceDocument,
  type SourceAdapterKey,
} from '@paperpilot/shared';
import { handleFirestoreError, OperationType, requireFirestore } from './firebase';

const PRIMARY_ADMIN_EMAIL = 'bilalmengrani6@gmail.com';

function timestampToIso(value: unknown, fallback = new Date(0).toISOString()): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') {
    return value;
  }
  return fallback;
}

export async function checkCurrentUserIsAdmin(user: User | null): Promise<boolean> {
  if (!user) return false;
  if (user.emailVerified && user.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL) {
    return true;
  }
  try {
    const db = requireFirestore();
    const adminSnap = await getDoc(doc(db, 'admins', user.uid));
    return adminSnap.exists();
  } catch {
    return false;
  }
}

export async function fetchCatalogueQualifications(
  includeInactive = false,
): Promise<CatalogueQualification[]> {
  try {
    const db = requireFirestore();
    const constraints: QueryConstraint[] = includeInactive
      ? [limit(25)]
      : [where('isActive', '==', true), limit(25)];
    const snap = await getDocs(query(collection(db, 'catalogue_qualifications'), ...constraints));
    return snap.docs
      .map((d) => {
        const data = d.data() as CatalogueQualificationDocument;
        return {
          id: d.id,
          board: data.board,
          qualification: data.qualification,
          name: data.name,
          description: data.description,
          displayOrder: data.displayOrder,
          isActive: data.isActive,
          createdAt: timestampToIso(data.createdAt),
          updatedAt: timestampToIso(data.updatedAt),
        } satisfies CatalogueQualification;
      })
      .sort((a, b) => a.displayOrder - b.displayOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'catalogue_qualifications');
  }
}

export async function fetchCatalogueSubjects(
  qualification: Qualification | 'all',
  includeInactive = false,
): Promise<CatalogueSubject[]> {
  try {
    const db = requireFirestore();
    const constraints: QueryConstraint[] = [];
    if (!includeInactive) {
      constraints.push(where('isActive', '==', true));
    }
    if (qualification !== 'all') {
      constraints.push(where('qualification', '==', qualification));
    }
    constraints.push(limit(120));

    const snap = await getDocs(query(collection(db, 'catalogue_subjects'), ...constraints));
    return snap.docs
      .map((d) => {
        const data = d.data() as CatalogueSubjectDocument;
        return {
          id: d.id,
          qualificationId: data.qualificationId,
          board: data.board,
          qualification: data.qualification,
          subjectCode: data.subjectCode,
          subjectName: data.subjectName,
          subjectGroup: data.subjectGroup,
          officialInfoUrl: data.officialInfoUrl,
          isActive: data.isActive,
          createdAt: timestampToIso(data.createdAt),
          updatedAt: timestampToIso(data.updatedAt),
        } satisfies CatalogueSubject;
      })
      .sort((a, b) => a.subjectName.localeCompare(b.subjectName));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'catalogue_subjects');
  }
}

export async function fetchCatalogueSyllabuses(
  subjectId?: string,
  includeInactive = false,
): Promise<CatalogueSyllabus[]> {
  try {
    const db = requireFirestore();
    const constraints: QueryConstraint[] = [];
    if (!includeInactive) {
      constraints.push(where('isActive', '==', true));
    }
    if (subjectId) {
      constraints.push(where('subjectId', '==', subjectId));
    }
    constraints.push(limit(120));

    const snap = await getDocs(query(collection(db, 'catalogue_syllabuses'), ...constraints));
    return snap.docs.map((d) => {
      const data = d.data() as CatalogueSyllabusDocument;
      return {
        id: d.id,
        qualificationId: data.qualificationId,
        subjectId: data.subjectId,
        board: data.board,
        qualification: data.qualification,
        subjectCode: data.subjectCode,
        syllabusCode: data.syllabusCode,
        syllabusVersion: data.syllabusVersion,
        effectiveFromYear: data.effectiveFromYear,
        effectiveToYear: data.effectiveToYear,
        officialSyllabusUrl: data.officialSyllabusUrl,
        isActive: data.isActive,
        createdAt: timestampToIso(data.createdAt),
        updatedAt: timestampToIso(data.updatedAt),
      } satisfies CatalogueSyllabus;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'catalogue_syllabuses');
  }
}

export async function fetchExamSessions(
  qualification: Qualification | 'all',
  includeInactive = false,
): Promise<ExamSessionRecord[]> {
  try {
    const db = requireFirestore();
    const constraints: QueryConstraint[] = [];
    if (!includeInactive) {
      constraints.push(where('isActive', '==', true));
    }
    if (qualification !== 'all') {
      constraints.push(where('qualification', '==', qualification));
    }
    constraints.push(limit(120));

    const snap = await getDocs(query(collection(db, 'exam_sessions'), ...constraints));
    return snap.docs
      .map((d) => {
        const data = d.data() as ExamSessionDocument;
        return {
          id: d.id,
          board: data.board,
          qualificationId: data.qualificationId,
          qualification: data.qualification,
          year: data.year,
          session: data.session,
          sessionCode: data.sessionCode,
          label: data.label,
          isActive: data.isActive,
          createdAt: timestampToIso(data.createdAt),
          updatedAt: timestampToIso(data.updatedAt),
        } satisfies ExamSessionRecord;
      })
      .sort((a, b) => b.year - a.year || a.session.localeCompare(b.session));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'exam_sessions');
  }
}

export async function fetchPaperComponents(
  subjectId?: string,
  includeInactive = false,
): Promise<PaperComponent[]> {
  try {
    const db = requireFirestore();
    const constraints: QueryConstraint[] = [];
    if (!includeInactive) {
      constraints.push(where('isActive', '==', true));
    }
    if (subjectId) {
      constraints.push(where('subjectId', '==', subjectId));
    }
    constraints.push(limit(150));

    const snap = await getDocs(query(collection(db, 'paper_components'), ...constraints));
    return snap.docs
      .map((d) => {
        const data = d.data() as PaperComponentDocument;
        return {
          id: d.id,
          qualificationId: data.qualificationId,
          subjectId: data.subjectId,
          syllabusId: data.syllabusId,
          subjectCode: data.subjectCode,
          paperNumber: data.paperNumber,
          variant: data.variant,
          componentCode: data.componentCode,
          title: data.title,
          assessmentType: data.assessmentType,
          durationMinutes: data.durationMinutes,
          totalMarks: data.totalMarks,
          isActive: data.isActive,
          createdAt: timestampToIso(data.createdAt),
          updatedAt: timestampToIso(data.updatedAt),
        } satisfies PaperComponent;
      })
      .sort(
        (a, b) =>
          a.paperNumber.localeCompare(b.paperNumber) ||
          a.componentCode.localeCompare(b.componentCode),
      );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'paper_components');
  }
}

export async function fetchResourceSources(includeInactive = false): Promise<ResourceSource[]> {
  try {
    const db = requireFirestore();
    const constraints: QueryConstraint[] = includeInactive
      ? [limit(50)]
      : [where('isActive', '==', true), limit(50)];
    const snap = await getDocs(query(collection(db, 'resource_sources'), ...constraints));
    return snap.docs.map((d) => {
      const data = d.data() as ResourceSourceDocument;
      return {
        id: d.id,
        name: data.name,
        providerType: data.providerType,
        adapterKey: data.adapterKey,
        baseUrl: data.baseUrl,
        attributionText: data.attributionText,
        termsSummary: data.termsSummary,
        supportsInlineEmbed: data.supportsInlineEmbed,
        hasPublicApi: data.hasPublicApi,
        redistributionPermitted: data.redistributionPermitted,
        availabilityStatus: data.availabilityStatus,
        isActive: data.isActive,
        createdAt: timestampToIso(data.createdAt),
        updatedAt: timestampToIso(data.updatedAt),
      } satisfies ResourceSource;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'resource_sources');
  }
}

function mapRepositoryResourceDoc(
  snap: QueryDocumentSnapshot<DocumentData, DocumentData>,
): RepositoryResource {
  const data = snap.data() as RepositoryResourceDocument;
  return {
    id: snap.id,
    board: data.board,
    qualificationId: data.qualificationId,
    qualification: data.qualification,
    subjectId: data.subjectId,
    subjectCode: data.subjectCode,
    subjectName: data.subjectName,
    syllabusId: data.syllabusId,
    syllabusCode: data.syllabusCode,
    sessionId: data.sessionId,
    examYear: data.examYear,
    examSession: data.examSession,
    componentId: data.componentId,
    paperNumber: data.paperNumber,
    paperVariant: data.paperVariant,
    componentCode: data.componentCode,
    resourceType: data.resourceType,
    documentTitle: data.documentTitle,
    sourceId: data.sourceId,
    sourceName: data.sourceName,
    providerType: data.providerType,
    sourceUrl: data.sourceUrl,
    allowEmbed: data.allowEmbed,
    accessPermission: data.accessPermission,
    isPublicCatalog: data.isPublicCatalog,
    availabilityStatus: data.availabilityStatus,
    fileFormat: data.fileFormat,
    dedupeKey: data.dedupeKey,
    pairedPaperGroupKey: data.pairedPaperGroupKey,
    searchTokens: data.searchTokens,
    notes: data.notes,
    createdByUid: data.createdByUid,
    createdAt: timestampToIso(data.createdAt),
    updatedAt: timestampToIso(data.updatedAt),
  };
}

function buildResourceQueryConstraints(
  filters: RepositoryFilterParams,
  isAdmin: boolean,
): QueryConstraint[] {
  const constraints: QueryConstraint[] = [];
  if (!isAdmin) {
    constraints.push(where('isPublicCatalog', '==', true));
  }
  if (filters.qualification !== 'all') {
    constraints.push(where('qualification', '==', filters.qualification));
  }
  if (filters.subjectCode !== 'all') {
    constraints.push(where('subjectCode', '==', filters.subjectCode));
  }
  if (filters.examYear !== 'all') {
    constraints.push(where('examYear', '==', filters.examYear));
  }
  if (filters.examSession !== 'all') {
    constraints.push(where('examSession', '==', filters.examSession));
  }
  if (filters.paperNumber !== 'all') {
    constraints.push(where('paperNumber', '==', filters.paperNumber));
  }
  if (filters.paperVariant !== 'all') {
    constraints.push(where('paperVariant', '==', filters.paperVariant));
  }
  if (filters.resourceType !== 'all') {
    constraints.push(where('resourceType', '==', filters.resourceType));
  }

  const trimmedToken = filters.searchQuery
    .trim()
    .toLowerCase()
    .split(/\s+/)[0]
    ?.replace(/[^a-z0-9./-]+/g, '');
  if (trimmedToken && trimmedToken.length >= 2) {
    constraints.push(where('searchTokens', 'array-contains', trimmedToken));
  }

  return constraints;
}

function matchesFiltersInMemory(
  item: RepositoryResource,
  filters: RepositoryFilterParams,
): boolean {
  if (filters.qualification !== 'all' && item.qualification !== filters.qualification) {
    return false;
  }
  if (filters.subjectCode !== 'all' && item.subjectCode !== filters.subjectCode) {
    return false;
  }
  if (filters.examYear !== 'all' && item.examYear !== filters.examYear) {
    return false;
  }
  if (filters.examSession !== 'all' && item.examSession !== filters.examSession) {
    return false;
  }
  if (filters.paperNumber !== 'all' && item.paperNumber !== filters.paperNumber) {
    return false;
  }
  if (filters.paperVariant !== 'all' && item.paperVariant !== filters.paperVariant) {
    return false;
  }
  if (filters.resourceType !== 'all' && item.resourceType !== filters.resourceType) {
    return false;
  }
  if (filters.searchQuery.trim()) {
    const terms = filters.searchQuery.trim().toLowerCase().split(/\s+/);
    const haystack = [
      item.subjectCode,
      item.subjectName,
      item.syllabusCode,
      item.documentTitle,
      item.componentCode,
      String(item.examYear),
      item.examSession,
      item.paperNumber,
    ]
      .join(' ')
      .toLowerCase();
    for (const term of terms) {
      if (!haystack.includes(term)) return false;
    }
  }
  return true;
}

export interface RepositoryQueryPageResult {
  items: RepositoryResource[];
  hasNextPage: boolean;
  lastDocSnapshot: QueryDocumentSnapshot<DocumentData, DocumentData> | null;
  totalCount: number | null;
}

export async function queryRepositoryResourcesPage(params: {
  filters: RepositoryFilterParams;
  cursor?: QueryDocumentSnapshot<DocumentData, DocumentData> | null;
  isAdmin: boolean;
}): Promise<RepositoryQueryPageResult> {
  const { filters, cursor, isAdmin } = params;
  const db = requireFirestore();
  const baseCol = collection(db, 'repository_resources');
  const constraints = buildResourceQueryConstraints(filters, isAdmin);

  try {
    const fullConstraints: QueryConstraint[] = [
      ...constraints,
      orderBy(documentId()),
      ...(cursor ? [startAfter(cursor)] : []),
      limit(filters.pageSize + 1),
    ];

    const [snap, countSnap] = await Promise.all([
      getDocs(query(baseCol, ...fullConstraints)),
      getCountFromServer(query(baseCol, ...constraints)).catch(() => null),
    ]);

    const hasNextPage = snap.docs.length > filters.pageSize;
    const pageDocs = hasNextPage ? snap.docs.slice(0, filters.pageSize) : snap.docs;
    const items = pageDocs
      .map(mapRepositoryResourceDoc)
      .filter((item) => matchesFiltersInMemory(item, filters));

    return {
      items,
      hasNextPage,
      lastDocSnapshot: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1]! : null,
      totalCount: countSnap ? countSnap.data().count : null,
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : '';
    const isIndexError = msg.includes('failed-precondition') || msg.includes('requires an index');
    if (!isIndexError) {
      handleFirestoreError(error, OperationType.LIST, 'repository_resources');
    }

    // Indexed fallback preserving server-side qualification & access isolation
    const fallbackConstraints: QueryConstraint[] = [];
    if (!isAdmin) {
      fallbackConstraints.push(where('isPublicCatalog', '==', true));
    }
    if (filters.qualification !== 'all') {
      fallbackConstraints.push(where('qualification', '==', filters.qualification));
    }
    fallbackConstraints.push(limit(120));

    const snap = await getDocs(query(baseCol, ...fallbackConstraints));
    const matched = snap.docs
      .map(mapRepositoryResourceDoc)
      .filter((item) => matchesFiltersInMemory(item, filters));

    return {
      items: matched.slice(0, filters.pageSize),
      hasNextPage: matched.length > filters.pageSize,
      lastDocSnapshot: null,
      totalCount: matched.length,
    };
  }
}

export async function fetchPairedRepositoryResources(
  pairedPaperGroupKey: string,
  isAdmin: boolean,
): Promise<RepositoryResource[]> {
  try {
    const db = requireFirestore();
    const constraints: QueryConstraint[] = isAdmin
      ? [where('pairedPaperGroupKey', '==', pairedPaperGroupKey), limit(12)]
      : [
          where('isPublicCatalog', '==', true),
          where('pairedPaperGroupKey', '==', pairedPaperGroupKey),
          limit(12),
        ];
    const snap = await getDocs(query(collection(db, 'repository_resources'), ...constraints));
    return snap.docs.map(mapRepositoryResourceDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'repository_resources');
  }
}

/**
 * Seeds the genuine Cambridge qualification, subject, syllabus, sitting, paper component,
 * and source metadata into Firestore. Strictly excludes fabricated exam PDF URLs.
 */
export async function seedGenuineCambridgeCatalogue(): Promise<{
  qualifications: number;
  subjects: number;
  syllabuses: number;
  sessions: number;
  components: number;
  sources: number;
}> {
  const db = requireFirestore();
  const operations: {
    path: [string, string];
    data: Record<string, unknown>;
  }[] = [];

  for (const qualSeed of CAMBRIDGE_QUALIFICATION_SEEDS) {
    const qualId = buildQualificationDocId('Cambridge International', qualSeed.qualification);
    operations.push({
      path: ['catalogue_qualifications', qualId],
      data: {
        board: 'Cambridge International',
        qualification: qualSeed.qualification,
        name: qualSeed.name,
        description: qualSeed.description,
        displayOrder: qualSeed.displayOrder,
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });

    for (const year of CAMBRIDGE_EXAM_YEARS) {
      for (const session of CAMBRIDGE_SESSIONS_PER_QUALIFICATION) {
        const sessionId = buildExamSessionDocId(qualId, year, session);
        operations.push({
          path: ['exam_sessions', sessionId],
          data: {
            board: 'Cambridge International',
            qualificationId: qualId,
            qualification: qualSeed.qualification,
            year,
            session,
            sessionCode: buildExamSessionCode(year, session),
            label: `${session} ${year}`,
            isActive: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        });
      }
    }
  }

  let syllabusCount = 0;
  let componentCount = 0;

  for (const subjectSeed of CAMBRIDGE_SUBJECT_SEEDS) {
    const qualId = buildQualificationDocId('Cambridge International', subjectSeed.qualification);
    const subjectId = buildCatalogueSubjectDocId(qualId, subjectSeed.subjectCode);

    operations.push({
      path: ['catalogue_subjects', subjectId],
      data: {
        qualificationId: qualId,
        board: 'Cambridge International',
        qualification: subjectSeed.qualification,
        subjectCode: subjectSeed.subjectCode,
        subjectName: subjectSeed.subjectName,
        subjectGroup: subjectSeed.subjectGroup,
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });

    const syllabusVersion = subjectSeed.syllabusVersion;
    const syllabusId = buildCatalogueSyllabusDocId(
      subjectId,
      subjectSeed.subjectCode,
      syllabusVersion,
    );
    syllabusCount += 1;
    operations.push({
      path: ['catalogue_syllabuses', syllabusId],
      data: {
        qualificationId: qualId,
        subjectId,
        board: 'Cambridge International',
        qualification: subjectSeed.qualification,
        subjectCode: subjectSeed.subjectCode,
        syllabusCode: subjectSeed.subjectCode,
        syllabusVersion,
        effectiveFromYear: subjectSeed.effectiveFromYear,
        effectiveToYear: subjectSeed.effectiveToYear,
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });

    for (const comp of subjectSeed.components) {
      const componentId = buildPaperComponentDocId(subjectId, comp.paperNumber, comp.variant);
      componentCount += 1;
      operations.push({
        path: ['paper_components', componentId],
        data: {
          qualificationId: qualId,
          subjectId,
          syllabusId,
          subjectCode: subjectSeed.subjectCode,
          paperNumber: comp.paperNumber,
          variant: comp.variant,
          componentCode: comp.componentCode,
          title: comp.title,
          assessmentType: comp.assessmentType,
          durationMinutes: comp.durationMinutes,
          totalMarks: comp.totalMarks,
          isActive: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }
  }

  for (const sourceSeed of CAMBRIDGE_SOURCE_SEEDS) {
    const sourceId = buildResourceSourceDocId(sourceSeed.adapterKey, sourceSeed.slug);
    operations.push({
      path: ['resource_sources', sourceId],
      data: {
        name: sourceSeed.name,
        providerType: sourceSeed.providerType,
        adapterKey: sourceSeed.adapterKey,
        baseUrl: sourceSeed.baseUrl,
        attributionText: sourceSeed.attributionText,
        termsSummary: sourceSeed.termsSummary,
        supportsInlineEmbed: sourceSeed.supportsInlineEmbed,
        hasPublicApi: sourceSeed.hasPublicApi,
        redistributionPermitted: sourceSeed.redistributionPermitted,
        availabilityStatus: sourceSeed.availabilityStatus,
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });
  }

  // Commit in batches <= 400 writes (within Firestore 500-op transaction limit)
  try {
    for (let i = 0; i < operations.length; i += 400) {
      const chunk = operations.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const op of chunk) {
        batch.set(doc(db, op.path[0], op.path[1]), op.data);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'catalogue_seed');
  }

  return {
    qualifications: CAMBRIDGE_QUALIFICATION_SEEDS.length,
    subjects: CAMBRIDGE_SUBJECT_SEEDS.length,
    syllabuses: syllabusCount,
    sessions: operations.filter((o) => o.path[0] === 'exam_sessions').length,
    components: componentCount,
    sources: CAMBRIDGE_SOURCE_SEEDS.length,
  };
}

export async function createCatalogueQualification(
  input: CreateCatalogueQualificationInput,
): Promise<string> {
  const parsed = createCatalogueQualificationSchema.parse(input);
  const db = requireFirestore();
  const id = buildQualificationDocId(parsed.board, parsed.qualification);
  try {
    await setDoc(doc(db, 'catalogue_qualifications', id), {
      board: parsed.board,
      qualification: parsed.qualification,
      name: parsed.name,
      description: parsed.description,
      displayOrder: parsed.displayOrder,
      isActive: parsed.isActive,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `catalogue_qualifications/${id}`);
  }
}

export async function toggleCatalogueQualificationActive(
  id: string,
  isActive: boolean,
): Promise<void> {
  const db = requireFirestore();
  try {
    await updateDoc(doc(db, 'catalogue_qualifications', id), {
      isActive,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `catalogue_qualifications/${id}`);
  }
}

export async function createCatalogueSubject(input: CreateCatalogueSubjectInput): Promise<string> {
  const parsed = createCatalogueSubjectSchema.parse(input);
  const db = requireFirestore();
  const id = buildCatalogueSubjectDocId(parsed.qualificationId, parsed.subjectCode);
  try {
    await setDoc(doc(db, 'catalogue_subjects', id), {
      qualificationId: parsed.qualificationId,
      board: parsed.board,
      qualification: parsed.qualification,
      subjectCode: parsed.subjectCode,
      subjectName: parsed.subjectName,
      subjectGroup: parsed.subjectGroup,
      ...(parsed.officialInfoUrl?.trim() ? { officialInfoUrl: parsed.officialInfoUrl.trim() } : {}),
      isActive: parsed.isActive,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `catalogue_subjects/${id}`);
  }
}

export async function toggleCatalogueSubjectActive(id: string, isActive: boolean): Promise<void> {
  const db = requireFirestore();
  try {
    await updateDoc(doc(db, 'catalogue_subjects', id), {
      isActive,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `catalogue_subjects/${id}`);
  }
}

export async function createCatalogueSyllabus(
  input: CreateCatalogueSyllabusInput,
): Promise<string> {
  const parsed = createCatalogueSyllabusSchema.parse(input);
  const db = requireFirestore();
  const id = buildCatalogueSyllabusDocId(
    parsed.subjectId,
    parsed.syllabusCode,
    parsed.syllabusVersion,
  );
  try {
    await setDoc(doc(db, 'catalogue_syllabuses', id), {
      qualificationId: parsed.qualificationId,
      subjectId: parsed.subjectId,
      board: parsed.board,
      qualification: parsed.qualification,
      subjectCode: parsed.subjectCode,
      syllabusCode: parsed.syllabusCode,
      syllabusVersion: parsed.syllabusVersion,
      effectiveFromYear: parsed.effectiveFromYear,
      effectiveToYear: parsed.effectiveToYear,
      ...(parsed.officialSyllabusUrl?.trim()
        ? { officialSyllabusUrl: parsed.officialSyllabusUrl.trim() }
        : {}),
      isActive: parsed.isActive,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `catalogue_syllabuses/${id}`);
  }
}

export async function createExamSession(input: CreateExamSessionInput): Promise<string> {
  const parsed = createExamSessionSchema.parse(input);
  const db = requireFirestore();
  const id = buildExamSessionDocId(parsed.qualificationId, parsed.year, parsed.session);
  const sessionCode = buildExamSessionCode(parsed.year, parsed.session);
  try {
    await setDoc(doc(db, 'exam_sessions', id), {
      board: parsed.board,
      qualificationId: parsed.qualificationId,
      qualification: parsed.qualification,
      year: parsed.year,
      session: parsed.session,
      sessionCode,
      label: `${parsed.session} ${parsed.year}`,
      isActive: parsed.isActive,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `exam_sessions/${id}`);
  }
}

export async function createPaperComponent(input: CreatePaperComponentInput): Promise<string> {
  const parsed = createPaperComponentSchema.parse(input);
  const db = requireFirestore();
  const id = buildPaperComponentDocId(parsed.subjectId, parsed.paperNumber, parsed.variant);
  try {
    await setDoc(doc(db, 'paper_components', id), {
      qualificationId: parsed.qualificationId,
      subjectId: parsed.subjectId,
      ...(parsed.syllabusId ? { syllabusId: parsed.syllabusId } : {}),
      subjectCode: parsed.subjectCode,
      paperNumber: parsed.paperNumber,
      variant: parsed.variant,
      componentCode: parsed.componentCode,
      title: parsed.title,
      assessmentType: parsed.assessmentType,
      ...(typeof parsed.durationMinutes === 'number'
        ? { durationMinutes: parsed.durationMinutes }
        : {}),
      ...(typeof parsed.totalMarks === 'number' ? { totalMarks: parsed.totalMarks } : {}),
      isActive: parsed.isActive,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `paper_components/${id}`);
  }
}

export async function createResourceSource(input: CreateResourceSourceInput): Promise<string> {
  const parsed = createResourceSourceSchema.parse(input);
  const db = requireFirestore();
  const id = buildResourceSourceDocId(parsed.adapterKey, parsed.name);
  try {
    await setDoc(doc(db, 'resource_sources', id), {
      name: parsed.name,
      providerType: parsed.providerType,
      adapterKey: parsed.adapterKey,
      baseUrl: parsed.baseUrl,
      attributionText: parsed.attributionText,
      termsSummary: parsed.termsSummary,
      supportsInlineEmbed: parsed.supportsInlineEmbed,
      hasPublicApi: parsed.hasPublicApi,
      redistributionPermitted: parsed.redistributionPermitted,
      availabilityStatus: parsed.availabilityStatus,
      isActive: parsed.isActive,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `resource_sources/${id}`);
  }
}

export async function createRepositoryResource(params: {
  adminUid: string;
  input: CreateRepositoryResourceInput;
  qualification: CatalogueQualification | undefined;
  subject: CatalogueSubject | undefined;
  syllabus: CatalogueSyllabus | undefined;
  session: ExamSessionRecord | undefined;
  component: PaperComponent | undefined;
  source: ResourceSource | undefined;
}): Promise<string> {
  const parsed = createRepositoryResourceSchema.parse(params.input);
  const db = requireFirestore();

  const { dedupeKey, pairedPaperGroupKey } = assertValidRepositoryRelations({
    input: parsed,
    qualification: params.qualification,
    subject: params.subject,
    syllabus: params.syllabus,
    session: params.session,
    component: params.component,
    source: params.source,
    existingDedupeKeys: new Set<string>(),
  });

  const resourceId = buildRepositoryResourceDocId(dedupeKey);

  // Check duplicate in Firestore before writing
  const existingSnap = await getDoc(doc(db, 'repository_resources', resourceId));
  if (existingSnap.exists()) {
    throw new Error(
      `A central repository record already exists for ${params.subject!.subjectCode} (${params.session!.label}, component ${parsed.componentCode}, ${parsed.resourceType}).`,
    );
  }

  const syllabusCode = params.syllabus?.syllabusCode ?? params.subject!.subjectCode;
  const searchTokens = buildRepositorySearchTokens({
    subjectCode: params.subject!.subjectCode,
    subjectName: params.subject!.subjectName,
    syllabusCode,
    examYear: params.session!.year,
    examSession: params.session!.session,
    paperNumber: parsed.paperNumber,
    componentCode: parsed.componentCode,
    resourceType: parsed.resourceType,
    documentTitle: parsed.documentTitle,
  });

  const allowEmbed = Boolean(parsed.allowEmbed && params.source!.supportsInlineEmbed);
  const isPublicCatalog = parsed.accessPermission !== 'restricted_private';

  try {
    await setDoc(doc(db, 'repository_resources', resourceId), {
      board: params.qualification!.board,
      qualificationId: params.qualification!.id,
      qualification: params.qualification!.qualification,
      subjectId: params.subject!.id,
      subjectCode: params.subject!.subjectCode,
      subjectName: params.subject!.subjectName,
      ...(params.syllabus ? { syllabusId: params.syllabus.id } : {}),
      syllabusCode,
      sessionId: params.session!.id,
      examYear: params.session!.year,
      examSession: params.session!.session,
      ...(params.component ? { componentId: params.component.id } : {}),
      paperNumber: parsed.paperNumber,
      paperVariant: parsed.paperVariant,
      componentCode: parsed.componentCode,
      resourceType: parsed.resourceType,
      documentTitle: parsed.documentTitle,
      sourceId: params.source!.id,
      sourceName: params.source!.name,
      providerType: params.source!.providerType,
      ...(parsed.sourceUrl?.trim() ? { sourceUrl: parsed.sourceUrl.trim() } : {}),
      allowEmbed,
      accessPermission: parsed.accessPermission,
      isPublicCatalog,
      availabilityStatus: parsed.availabilityStatus,
      fileFormat: parsed.fileFormat,
      dedupeKey,
      pairedPaperGroupKey,
      searchTokens,
      ...(parsed.notes?.trim() ? { notes: parsed.notes.trim() } : {}),
      createdByUid: params.adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return resourceId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `repository_resources/${resourceId}`);
  }
}

export async function ingestManifestViaAdapter(params: {
  adminUid: string;
  adapterKey: SourceAdapterKey;
  source: ResourceSource;
  rawJson: string;
  qualifications: CatalogueQualification[];
  subjects: CatalogueSubject[];
  syllabuses: CatalogueSyllabus[];
  sessions: ExamSessionRecord[];
  components: PaperComponent[];
}): Promise<{ createdCount: number; skippedDuplicates: number }> {
  let rawPayload: unknown;
  try {
    rawPayload = JSON.parse(params.rawJson);
  } catch {
    throw new Error('Manifest must be valid JSON.');
  }

  const adapter = getSourceAdapter(params.adapterKey);
  const normalizedInputs = adapter.normalizeManifest(rawPayload, {
    source: params.source,
    qualifications: params.qualifications,
    subjects: params.subjects,
    syllabuses: params.syllabuses,
    sessions: params.sessions,
    components: params.components,
  });

  let createdCount = 0;
  let skippedDuplicates = 0;

  for (const input of normalizedInputs) {
    const qualification = params.qualifications.find((q) => q.id === input.qualificationId);
    const subject = params.subjects.find((s) => s.id === input.subjectId);
    const syllabus = input.syllabusId
      ? params.syllabuses.find((sy) => sy.id === input.syllabusId)
      : undefined;
    const session = params.sessions.find((se) => se.id === input.sessionId);
    const component = input.componentId
      ? params.components.find((c) => c.id === input.componentId)
      : undefined;

    try {
      await createRepositoryResource({
        adminUid: params.adminUid,
        input,
        qualification,
        subject,
        syllabus,
        session,
        component,
        source: params.source,
      });
      createdCount += 1;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.toLowerCase().includes('already exists')) {
        skippedDuplicates += 1;
      } else {
        throw err;
      }
    }
  }

  return { createdCount, skippedDuplicates };
}

export async function deleteRepositoryResource(resourceId: string): Promise<void> {
  const db = requireFirestore();
  try {
    await deleteDoc(doc(db, 'repository_resources', resourceId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `repository_resources/${resourceId}`);
  }
}

export async function fetchAdminsRoster(): Promise<(AdminDocument & { id: string })[]> {
  const db = requireFirestore();
  try {
    const snap = await getDocs(query(collection(db, 'admins'), limit(50)));
    return snap.docs.map((d) => {
      const data = d.data() as AdminDocument;
      return {
        id: d.id,
        userId: data.userId,
        label: data.label,
        grantedBy: data.grantedBy,
        createdAt: timestampToIso(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admins');
  }
}

export async function grantAdminAccess(params: {
  targetUid: string;
  label: string;
  grantedByUid: string;
}): Promise<void> {
  const db = requireFirestore();
  const uid = params.targetUid.trim();
  const label = params.label.trim();
  if (!uid || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) {
    throw new Error(
      'Target Firebase UID must be 1–128 alphanumeric, underscore, or hyphen characters.',
    );
  }
  if (!label || label.length > 80) {
    throw new Error('Admin label must be between 1 and 80 characters.');
  }
  try {
    await setDoc(doc(db, 'admins', uid), {
      userId: uid,
      label,
      grantedBy: params.grantedByUid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `admins/${uid}`);
  }
}

export async function revokeAdminAccess(targetUid: string): Promise<void> {
  const db = requireFirestore();
  try {
    await deleteDoc(doc(db, 'admins', targetUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `admins/${targetUid}`);
  }
}
