import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type {
  CreateSubjectInput,
  CreateSyllabusInput,
  CreateTopicInput,
  Qualification,
  Subject,
  Syllabus,
  Topic,
  UserSubjectSelection,
} from '@paperpilot/shared';
import {
  clearDevelopmentExampleRecords,
  createSubjectRecord,
  createSyllabusRecord,
  createTopicRecord,
  deleteSubjectRecord,
  deleteSyllabusRecord,
  deleteTopicSubtree,
  fetchAcademicWorkspace,
  importAuthorisedMetadataBundle,
  loadDevelopmentExampleRecords,
  removeUserSubjectRecord,
  saveUserSubjectEnrollments,
  updateTopicRecord,
  type AcademicWorkspaceState,
} from './academicRepository';
import { useAuth } from './auth';
import { formatAppError } from './firebase';

interface AcademicContextValue extends AcademicWorkspaceState {
  loading: boolean;
  error: string | null;
  reloadAcademicData: () => Promise<void>;
  addSubject: (input: CreateSubjectInput) => Promise<Subject>;
  removeSubject: (subjectId: string) => Promise<void>;
  addSyllabus: (input: CreateSyllabusInput) => Promise<Syllabus>;
  removeSyllabus: (syllabusId: string) => Promise<void>;
  addTopic: (input: CreateTopicInput) => Promise<Topic>;
  editTopic: (
    topicId: string,
    patch: {
      title: string;
      description?: string;
      parentTopicId: string | null;
      displayOrder: number;
    },
  ) => Promise<void>;
  removeTopic: (topicId: string) => Promise<void>;
  saveEnrollments: (selections: UserSubjectSelection[]) => Promise<void>;
  removeEnrollment: (userSubjectId: string) => Promise<void>;
  importMetadataBundle: (
    rawBundle: unknown,
  ) => Promise<{ subjectsCreated: number; syllabusesCreated: number; topicsCreated: number }>;
  loadExampleRecords: (qualification: Qualification) => Promise<Subject[]>;
  clearExampleRecords: () => Promise<void>;
}

const EMPTY_WORKSPACE: AcademicWorkspaceState = {
  subjects: [],
  syllabuses: [],
  topics: [],
  userSubjects: [],
};

const AcademicContext = createContext<AcademicContextValue | null>(null);

export function AcademicProvider({ children }: { children: ReactNode }) {
  const { user, authReady } = useAuth();
  const [workspace, setWorkspace] = useState<AcademicWorkspaceState>(EMPTY_WORKSPACE);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reloadAcademicData = useCallback(async () => {
    if (!user) {
      setWorkspace(EMPTY_WORKSPACE);
      setError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const next = await fetchAcademicWorkspace(user.uid);
      setWorkspace(next);
    } catch (err) {
      setError(formatAppError(err));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;

    const load = async () => {
      await Promise.resolve();
      if (cancelled) return;
      await reloadAcademicData();
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [authReady, reloadAcademicData]);

  const requireUserId = useCallback((): string => {
    if (!user) {
      throw new Error('Authentication is required before updating academic records.');
    }
    return user.uid;
  }, [user]);

  const addSubject = useCallback(
    async (input: CreateSubjectInput) => {
      const uid = requireUserId();
      const created = await createSubjectRecord(uid, input, workspace.subjects);
      await reloadAcademicData();
      return created;
    },
    [requireUserId, workspace.subjects, reloadAcademicData],
  );

  const removeSubject = useCallback(
    async (subjectId: string) => {
      const uid = requireUserId();
      await deleteSubjectRecord(uid, subjectId, workspace);
      await reloadAcademicData();
    },
    [requireUserId, workspace, reloadAcademicData],
  );

  const addSyllabus = useCallback(
    async (input: CreateSyllabusInput) => {
      const uid = requireUserId();
      const created = await createSyllabusRecord(
        uid,
        input,
        workspace.subjects,
        workspace.syllabuses,
      );
      await reloadAcademicData();
      return created;
    },
    [requireUserId, workspace.subjects, workspace.syllabuses, reloadAcademicData],
  );

  const removeSyllabus = useCallback(
    async (syllabusId: string) => {
      const uid = requireUserId();
      await deleteSyllabusRecord(uid, syllabusId, workspace);
      await reloadAcademicData();
    },
    [requireUserId, workspace, reloadAcademicData],
  );

  const addTopic = useCallback(
    async (input: CreateTopicInput) => {
      const uid = requireUserId();
      const created = await createTopicRecord(
        uid,
        input,
        workspace.subjects,
        workspace.syllabuses,
        workspace.topics,
      );
      await reloadAcademicData();
      return created;
    },
    [requireUserId, workspace.subjects, workspace.syllabuses, workspace.topics, reloadAcademicData],
  );

  const editTopic = useCallback(
    async (
      topicId: string,
      patch: {
        title: string;
        description?: string;
        parentTopicId: string | null;
        displayOrder: number;
      },
    ) => {
      const uid = requireUserId();
      await updateTopicRecord(
        uid,
        topicId,
        patch,
        workspace.subjects,
        workspace.syllabuses,
        workspace.topics,
      );
      await reloadAcademicData();
    },
    [requireUserId, workspace.subjects, workspace.syllabuses, workspace.topics, reloadAcademicData],
  );

  const removeTopic = useCallback(
    async (topicId: string) => {
      const uid = requireUserId();
      await deleteTopicSubtree(uid, topicId, workspace.topics);
      await reloadAcademicData();
    },
    [requireUserId, workspace.topics, reloadAcademicData],
  );

  const saveEnrollments = useCallback(
    async (selections: UserSubjectSelection[]) => {
      const uid = requireUserId();
      await saveUserSubjectEnrollments(
        uid,
        selections,
        workspace.subjects,
        workspace.syllabuses,
        workspace.userSubjects,
      );
      await reloadAcademicData();
    },
    [
      requireUserId,
      workspace.subjects,
      workspace.syllabuses,
      workspace.userSubjects,
      reloadAcademicData,
    ],
  );

  const removeEnrollment = useCallback(
    async (userSubjectId: string) => {
      const uid = requireUserId();
      await removeUserSubjectRecord(uid, userSubjectId);
      await reloadAcademicData();
    },
    [requireUserId, reloadAcademicData],
  );

  const importMetadataBundle = useCallback(
    async (rawBundle: unknown) => {
      const uid = requireUserId();
      const summary = await importAuthorisedMetadataBundle(
        uid,
        rawBundle,
        workspace.subjects,
        workspace.syllabuses,
      );
      await reloadAcademicData();
      return summary;
    },
    [requireUserId, workspace.subjects, workspace.syllabuses, reloadAcademicData],
  );

  const loadExampleRecords = useCallback(
    async (qualification: Qualification) => {
      const uid = requireUserId();
      const created = await loadDevelopmentExampleRecords(
        uid,
        qualification,
        workspace.subjects,
        workspace.syllabuses,
      );
      await reloadAcademicData();
      return created;
    },
    [requireUserId, workspace.subjects, workspace.syllabuses, reloadAcademicData],
  );

  const clearExampleRecords = useCallback(async () => {
    const uid = requireUserId();
    await clearDevelopmentExampleRecords(uid, workspace);
    await reloadAcademicData();
  }, [requireUserId, workspace, reloadAcademicData]);

  const value = useMemo<AcademicContextValue>(
    () => ({
      ...workspace,
      loading,
      error,
      reloadAcademicData,
      addSubject,
      removeSubject,
      addSyllabus,
      removeSyllabus,
      addTopic,
      editTopic,
      removeTopic,
      saveEnrollments,
      removeEnrollment,
      importMetadataBundle,
      loadExampleRecords,
      clearExampleRecords,
    }),
    [
      workspace,
      loading,
      error,
      reloadAcademicData,
      addSubject,
      removeSubject,
      addSyllabus,
      removeSyllabus,
      addTopic,
      editTopic,
      removeTopic,
      saveEnrollments,
      removeEnrollment,
      importMetadataBundle,
      loadExampleRecords,
      clearExampleRecords,
    ],
  );

  return <AcademicContext.Provider value={value}>{children}</AcademicContext.Provider>;
}

export function useAcademic(): AcademicContextValue {
  const ctx = useContext(AcademicContext);
  if (!ctx) {
    throw new Error('useAcademic must be used within an AcademicProvider.');
  }
  return ctx;
}
