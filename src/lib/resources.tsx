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
  CreateResourceCollectionInput,
  CreateResourceInput,
  Resource,
  ResourceCollection,
} from '@paperpilot/shared';
import { useAcademic } from './academic';
import { useAuth } from './auth';
import { formatAppError } from './firebase';
import {
  attachLocalPdfToResource,
  clearOriginalSampleResources,
  createResourceCollection,
  createResourceRecord,
  deleteResourceCollection,
  deleteResourceRecord,
  fetchResourceLibrary,
  importAuthorisedResourceBundle,
  loadOriginalSampleResources,
  recordResourceAccess,
  setResourceInCollection,
  toggleResourceBookmark,
  type ResourceLibraryState,
} from './resourceRepository';

interface ResourcesContextValue extends ResourceLibraryState {
  loading: boolean;
  error: string | null;
  reloadResources: () => Promise<void>;
  addResource: (input: CreateResourceInput, localFile?: File | null) => Promise<Resource>;
  attachLocalPdf: (resource: Resource, file: File) => Promise<void>;
  removeResource: (resourceId: string) => Promise<void>;
  toggleBookmark: (resourceId: string) => Promise<void>;
  markAccessed: (resourceId: string) => Promise<void>;
  addCollection: (input: CreateResourceCollectionInput) => Promise<ResourceCollection>;
  removeCollection: (collectionId: string) => Promise<void>;
  toggleCollectionMembership: (
    collectionId: string,
    resourceId: string,
    include: boolean,
  ) => Promise<void>;
  importResourceBundle: (rawBundle: unknown) => Promise<{ resourcesCreated: number }>;
  loadSampleResources: () => Promise<{ resourcesCreated: number; subjectsCreated: number }>;
  clearSampleResources: () => Promise<void>;
}

const EMPTY_LIBRARY: ResourceLibraryState = {
  resources: [],
  bookmarks: [],
  collections: [],
  collectionItems: [],
  activities: [],
  attemptedPaperCounts: {},
  localStoredResourceIds: [],
};

const ResourcesContext = createContext<ResourcesContextValue | null>(null);

export function ResourcesProvider({ children }: { children: ReactNode }) {
  const { user, authReady } = useAuth();
  const { subjects, syllabuses, reloadAcademicData } = useAcademic();
  const [library, setLibrary] = useState<ResourceLibraryState>(EMPTY_LIBRARY);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reloadResources = useCallback(async () => {
    if (!user) {
      setLibrary(EMPTY_LIBRARY);
      setError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const next = await fetchResourceLibrary(user.uid);
      setLibrary(next);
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
      await reloadResources();
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [authReady, reloadResources]);

  const requireUserId = useCallback((): string => {
    if (!user) {
      throw new Error('Authentication is required to manage study resources.');
    }
    return user.uid;
  }, [user]);

  const addResource = useCallback(
    async (input: CreateResourceInput, localFile?: File | null) => {
      const uid = requireUserId();
      const created = await createResourceRecord(uid, input, subjects, syllabuses, localFile);
      await reloadResources();
      return created;
    },
    [requireUserId, subjects, syllabuses, reloadResources],
  );

  const attachLocalPdf = useCallback(
    async (resource: Resource, file: File) => {
      const uid = requireUserId();
      await attachLocalPdfToResource(uid, resource, file);
      await reloadResources();
    },
    [requireUserId, reloadResources],
  );

  const removeResource = useCallback(
    async (resourceId: string) => {
      const uid = requireUserId();
      await deleteResourceRecord(uid, resourceId, library);
      await reloadResources();
    },
    [requireUserId, library, reloadResources],
  );

  const toggleBookmark = useCallback(
    async (resourceId: string) => {
      const uid = requireUserId();
      const existing = library.bookmarks.find((bm) => bm.resourceId === resourceId);
      await toggleResourceBookmark(uid, resourceId, existing);
      await reloadResources();
    },
    [requireUserId, library.bookmarks, reloadResources],
  );

  const markAccessed = useCallback(
    async (resourceId: string) => {
      const uid = requireUserId();
      const existing = library.activities.find((act) => act.resourceId === resourceId);
      await recordResourceAccess(uid, resourceId, existing);
      await reloadResources();
    },
    [requireUserId, library.activities, reloadResources],
  );

  const addCollection = useCallback(
    async (input: CreateResourceCollectionInput) => {
      const uid = requireUserId();
      const created = await createResourceCollection(uid, input);
      await reloadResources();
      return created;
    },
    [requireUserId, reloadResources],
  );

  const removeCollection = useCallback(
    async (collectionId: string) => {
      const uid = requireUserId();
      await deleteResourceCollection(uid, collectionId, library.collectionItems);
      await reloadResources();
    },
    [requireUserId, library.collectionItems, reloadResources],
  );

  const toggleCollectionMembership = useCallback(
    async (collectionId: string, resourceId: string, include: boolean) => {
      const uid = requireUserId();
      await setResourceInCollection(uid, collectionId, resourceId, include);
      await reloadResources();
    },
    [requireUserId, reloadResources],
  );

  const importResourceBundle = useCallback(
    async (rawBundle: unknown) => {
      const uid = requireUserId();
      const summary = await importAuthorisedResourceBundle(uid, rawBundle, subjects, syllabuses);
      await reloadResources();
      return summary;
    },
    [requireUserId, subjects, syllabuses, reloadResources],
  );

  const loadSampleResources = useCallback(async () => {
    const uid = requireUserId();
    const result = await loadOriginalSampleResources(uid, subjects, syllabuses);
    if (result.subjectsCreated > 0) {
      await reloadAcademicData();
    }
    await reloadResources();
    return result;
  }, [requireUserId, subjects, syllabuses, reloadAcademicData, reloadResources]);

  const clearSampleResources = useCallback(async () => {
    const uid = requireUserId();
    await clearOriginalSampleResources(uid, library);
    await reloadResources();
  }, [requireUserId, library, reloadResources]);

  const value = useMemo<ResourcesContextValue>(
    () => ({
      ...library,
      loading,
      error,
      reloadResources,
      addResource,
      attachLocalPdf,
      removeResource,
      toggleBookmark,
      markAccessed,
      addCollection,
      removeCollection,
      toggleCollectionMembership,
      importResourceBundle,
      loadSampleResources,
      clearSampleResources,
    }),
    [
      library,
      loading,
      error,
      reloadResources,
      addResource,
      attachLocalPdf,
      removeResource,
      toggleBookmark,
      markAccessed,
      addCollection,
      removeCollection,
      toggleCollectionMembership,
      importResourceBundle,
      loadSampleResources,
      clearSampleResources,
    ],
  );

  return <ResourcesContext.Provider value={value}>{children}</ResourcesContext.Provider>;
}

export function useResources(): ResourcesContextValue {
  const ctx = useContext(ResourcesContext);
  if (!ctx) {
    throw new Error('useResources must be used within a ResourcesProvider.');
  }
  return ctx;
}
