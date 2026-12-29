import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  type DocumentData,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  profileSchema,
  profileUpdateSchema,
  type Profile,
  type ProfileUpdatePayload,
} from '@paperpilot/shared';
import { auth, handleFirestoreError, OperationType, requireFirestore } from './firebase';

function formatTimestamp(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') {
    return value;
  }
  return new Date().toISOString();
}

export function resolveDefaultTimezone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return tz && tz.length <= 64 ? tz : 'UTC';
  } catch {
    return 'UTC';
  }
}

export function parseProfileDocument(
  raw: DocumentData | undefined,
  expectedUid: string,
): Profile | null {
  if (!raw) return null;
  const normalized = {
    userId: typeof raw.userId === 'string' ? raw.userId : expectedUid,
    displayName: typeof raw.displayName === 'string' ? raw.displayName : 'Student',
    board: raw.board,
    qualification: raw.qualification,
    timezone: typeof raw.timezone === 'string' ? raw.timezone : 'UTC',
    dailyGoalMinutes: typeof raw.dailyGoalMinutes === 'number' ? raw.dailyGoalMinutes : 45,
    onboardingCompleted:
      typeof raw.onboardingCompleted === 'boolean' ? raw.onboardingCompleted : false,
    onboardingStep:
      typeof raw.onboardingStep === 'number' && raw.onboardingStep >= 1 && raw.onboardingStep <= 6
        ? raw.onboardingStep
        : 1,
    createdAt: formatTimestamp(raw.createdAt),
    updatedAt: formatTimestamp(raw.updatedAt),
  };

  const parsed = profileSchema.safeParse(normalized);
  if (!parsed.success) {
    throw new Error(`Invalid stored profile structure: ${parsed.error.message}`);
  }
  return parsed.data;
}

/**
 * Ensures the caller is signed in and only requests their own authenticated UID.
 */
export function assertAuthenticatedOwner(requestedUserId: string): string {
  const activeUid = auth?.currentUser?.uid;
  if (!activeUid) {
    throw new Error('Authentication is required to access student profiles.');
  }
  if (activeUid !== requestedUserId) {
    throw new Error('Access denied: you may only access your own student profile.');
  }
  return activeUid;
}

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const ownerUid = assertAuthenticatedOwner(userId);
  const firestore = requireFirestore();
  const path = `profiles/${ownerUid}`;

  try {
    const snapshot = await getDoc(doc(firestore, 'profiles', ownerUid));
    if (!snapshot.exists()) {
      return null;
    }
    return parseProfileDocument(snapshot.data(), ownerUid);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function ensureProfile(user: User): Promise<Profile> {
  const ownerUid = assertAuthenticatedOwner(user.uid);
  const existing = await fetchProfile(ownerUid);
  if (existing) {
    return existing;
  }

  const firestore = requireFirestore();
  const path = `profiles/${ownerUid}`;

  const fallbackName =
    user.displayName?.trim() || user.email?.split('@')[0]?.slice(0, 80) || 'Cambridge Student';

  const validatedInput = profileUpdateSchema.parse({
    displayName: fallbackName.slice(0, 80),
    board: 'Cambridge International',
    qualification: 'IGCSE',
    timezone: resolveDefaultTimezone(),
    dailyGoalMinutes: 45,
    onboardingCompleted: false,
    onboardingStep: 1,
  });

  try {
    await setDoc(doc(firestore, 'profiles', ownerUid), {
      userId: ownerUid,
      displayName: validatedInput.displayName,
      board: validatedInput.board,
      qualification: validatedInput.qualification,
      timezone: validatedInput.timezone,
      dailyGoalMinutes: validatedInput.dailyGoalMinutes,
      onboardingCompleted: false,
      onboardingStep: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const created = await fetchProfile(ownerUid);
    if (!created) {
      throw new Error('Profile could not be verified after creation.');
    }
    return created;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProfilePreferences(
  userId: string,
  input: ProfileUpdatePayload,
): Promise<Profile> {
  const ownerUid = assertAuthenticatedOwner(userId);
  const validated = profileUpdateSchema.parse(input);
  const firestore = requireFirestore();
  const path = `profiles/${ownerUid}`;

  try {
    const payload: Record<string, unknown> = {
      displayName: validated.displayName,
      board: validated.board,
      qualification: validated.qualification,
      timezone: validated.timezone,
      dailyGoalMinutes: validated.dailyGoalMinutes,
      updatedAt: serverTimestamp(),
    };
    if (typeof validated.onboardingCompleted === 'boolean') {
      payload.onboardingCompleted = validated.onboardingCompleted;
    }
    if (typeof validated.onboardingStep === 'number') {
      payload.onboardingStep = validated.onboardingStep;
    }

    // Only non-sensitive editable academic fields + server updatedAt are sent.
    await updateDoc(doc(firestore, 'profiles', ownerUid), payload);

    const updated = await fetchProfile(ownerUid);
    if (!updated) {
      throw new Error('Profile not found after update.');
    }
    return updated;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
