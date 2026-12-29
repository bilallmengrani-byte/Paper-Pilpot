import type {
  AttemptResourceSource,
  ExamDraftSnapshot,
  Qualification,
  ResourceStorageKind,
} from '@paperpilot/shared';

const DRAFT_PREFIX = 'paperpilot:exam-draft:';
const PENDING_LAUNCH_KEY = 'paperpilot:exam-pending-launch';

export interface PendingAttemptLaunchTarget {
  paperId: string;
  paperTitle: string;
  resourceSource: AttemptResourceSource;
  storageKind: ResourceStorageKind;
  subjectCode: string;
  subjectName?: string;
  qualification?: Qualification;
  paperCode?: string;
  externalUrl?: string | null;
  canEmbed?: boolean;
  defaultDurationMinutes?: number;
}

function getStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function buildDraftStorageKey(userId: string, attemptId: string): string {
  return `${DRAFT_PREFIX}${userId}:${attemptId}`;
}

export function saveExamDraftLocally(snapshot: ExamDraftSnapshot): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.setItem(
      buildDraftStorageKey(snapshot.userId, snapshot.attemptId),
      JSON.stringify(snapshot),
    );
    return true;
  } catch {
    // Gracefully absorb storage quota or privacy-mode errors
    return false;
  }
}

export function loadExamDraftLocally(userId: string, attemptId: string): ExamDraftSnapshot | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(buildDraftStorageKey(userId, attemptId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ExamDraftSnapshot>;
    if (
      parsed.attemptId !== attemptId ||
      parsed.userId !== userId ||
      !Array.isArray(parsed.answers)
    ) {
      return null;
    }
    return {
      attemptId: parsed.attemptId,
      userId: parsed.userId,
      elapsedSeconds:
        typeof parsed.elapsedSeconds === 'number' && Number.isFinite(parsed.elapsedSeconds)
          ? Math.max(0, Math.floor(parsed.elapsedSeconds))
          : 0,
      activeAnswerId: typeof parsed.activeAnswerId === 'string' ? parsed.activeAnswerId : '',
      answers: parsed.answers,
      pendingSync: Boolean(parsed.pendingSync),
      lastSavedLocalAt:
        typeof parsed.lastSavedLocalAt === 'string'
          ? parsed.lastSavedLocalAt
          : new Date().toISOString(),
      lastSyncedRemoteAt:
        typeof parsed.lastSyncedRemoteAt === 'string' ? parsed.lastSyncedRemoteAt : undefined,
    };
  } catch {
    return null;
  }
}

export function clearExamDraftLocally(userId: string, attemptId: string): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(buildDraftStorageKey(userId, attemptId));
  } catch {
    // Ignore storage cleanup failures
  }
}

export function listPendingSyncAttemptIds(userId: string): Set<string> {
  const storage = getStorage();
  const pending = new Set<string>();
  if (!storage) return pending;
  const prefix = `${DRAFT_PREFIX}${userId}:`;
  try {
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (!key || !key.startsWith(prefix)) continue;
      const attemptId = key.slice(prefix.length);
      const draft = loadExamDraftLocally(userId, attemptId);
      if (draft && (draft.pendingSync || draft.answers.some((a) => a.dirty))) {
        pending.add(attemptId);
      }
    }
  } catch {
    // Ignore storage iteration issues
  }
  return pending;
}

/**
 * Lightweight handoff to open StartAttemptDialog on /exam-simulator pre-selected
 * with a resource clicked from /papers or /repository.
 */
export function setPendingAttemptLaunch(target: PendingAttemptLaunchTarget): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(PENDING_LAUNCH_KEY, JSON.stringify(target));
  } catch {
    // Ignore storage failures
  }
}

export function consumePendingAttemptLaunch(): PendingAttemptLaunchTarget | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(PENDING_LAUNCH_KEY);
    if (!raw) return null;
    storage.removeItem(PENDING_LAUNCH_KEY);
    const parsed = JSON.parse(raw) as Partial<PendingAttemptLaunchTarget>;
    if (
      typeof parsed.paperId !== 'string' ||
      typeof parsed.paperTitle !== 'string' ||
      typeof parsed.subjectCode !== 'string' ||
      (parsed.resourceSource !== 'personal_library' &&
        parsed.resourceSource !== 'cambridge_repository')
    ) {
      return null;
    }
    return parsed as PendingAttemptLaunchTarget;
  } catch {
    return null;
  }
}
