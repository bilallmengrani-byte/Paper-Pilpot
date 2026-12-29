import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type Auth,
  type User,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore, type Firestore } from 'firebase/firestore';
import { ZodError } from 'zod';
import { firebaseConfigSchema, type FirebaseClientConfig } from '@paperpilot/shared';
import rawFirebaseConfig from '../../firebase-applet-config.json';

export interface FirebaseConfigValidation {
  ok: boolean;
  config: FirebaseClientConfig | null;
  error: string | null;
}

export function validateFirebaseConfig(raw: unknown): FirebaseConfigValidation {
  const parsed = firebaseConfigSchema.safeParse(raw);
  if (parsed.success) {
    return { ok: true, config: parsed.data, error: null };
  }
  const issues = parsed.error.issues.map((i) => `${i.path.join('.') || 'config'}: ${i.message}`);
  return {
    ok: false,
    config: null,
    error: `Firebase configuration is incomplete or invalid (${issues.join('; ')}).`,
  };
}

export const firebaseConfigValidation = validateFirebaseConfig(rawFirebaseConfig);

let appInstance: FirebaseApp | null = null;
let dbInstance: Firestore | null = null;
let authInstance: Auth | null = null;

if (firebaseConfigValidation.ok && firebaseConfigValidation.config) {
  const cfg = firebaseConfigValidation.config;
  appInstance = initializeApp(cfg);
  // CRITICAL: Explicit firestoreDatabaseId is required for provisioned Enterprise database.
  dbInstance = getFirestore(appInstance, cfg.firestoreDatabaseId);
  authInstance = getAuth(appInstance);
  setPersistence(authInstance, browserLocalPersistence).catch((err) => {
    console.warn('Unable to apply browserLocalPersistence:', err);
  });
}

export const db = dbInstance;
export const auth = authInstance;
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

export function getFirebaseConsoleUrls() {
  const projectId = firebaseConfigValidation.config?.projectId ?? '';
  const databaseId = firebaseConfigValidation.config?.firestoreDatabaseId ?? '';
  const baseProjectUrl = projectId
    ? `https://console.firebase.google.com/project/${projectId}`
    : '';

  return {
    authProviders: baseProjectUrl ? `${baseProjectUrl}/authentication/providers` : '',
    authSettings: baseProjectUrl ? `${baseProjectUrl}/authentication/settings` : '',
    firestoreUpgrade:
      baseProjectUrl && databaseId
        ? `${baseProjectUrl}/firestore/databases/${databaseId}/data?openUpgradeDialog=true`
        : '',
  };
}

function requireAuth(): Auth {
  if (!auth) {
    throw new Error(firebaseConfigValidation.error || 'Firebase Auth is not configured.');
  }
  return auth;
}

export function requireFirestore(): Firestore {
  if (!db) {
    throw new Error(firebaseConfigValidation.error || 'Firebase Firestore is not configured.');
  }
  return db;
}

export function extractFirebaseErrorCode(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const rawCode = (error as { code?: unknown }).code;
    if (typeof rawCode === 'string' && rawCode.trim()) {
      return rawCode.trim();
    }
  }
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  const match = message.match(/\(((?:auth|firestore|storage|app)\/[a-z0-9-]+)\)/i);
  return match?.[1]?.toLowerCase() ?? '';
}

function stripRawFirebaseBoilerplate(message: string): string {
  return message
    .replace(/^Firebase:\s*/i, '')
    .replace(/\s*\((?:auth|firestore|storage|app)\/[a-z0-9-]+\)\.?$/i, '')
    .trim();
}

export function formatAuthError(error: unknown): string {
  const code = extractFirebaseErrorCode(error);
  const { authProviders, authSettings } = getFirebaseConsoleUrls();

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please check your details and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in or recovering your password.';
    case 'auth/weak-password':
      return 'Please choose a stronger password of at least 8 characters.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/missing-email':
      return 'Please enter your email address before continuing.';
    case 'auth/missing-password':
      return 'Please enter your password before continuing.';
    case 'auth/popup-closed-by-user':
      return 'The sign-in window was closed before finishing. Click Continue with Google whenever you are ready.';
    case 'auth/cancelled-popup-request':
      return 'A previous sign-in window was interrupted. Click Continue with Google once and complete the sign-in prompt.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google sign-in popup. Allow popups for this site and try again.';
    case 'auth/unauthorized-domain':
      return authSettings
        ? `This domain is not yet authorized for Firebase Authentication. Add it under Authentication → Settings → Authorized domains in Firebase Console (${authSettings}).`
        : 'This domain is not yet authorized for Firebase Authentication. Add it under Authentication → Settings → Authorized domains in Firebase Console.';
    case 'auth/operation-not-allowed':
      return authProviders
        ? `Email/Password sign-in is disabled by default in Firebase Console. Use Google Sign-In above right away, or enable Email/Password under Authentication → Sign-in method (${authProviders}).`
        : 'Email/Password sign-in is disabled by default in Firebase Console. Use Google Sign-In above right away, or enable Email/Password in Firebase Console (Authentication → Sign-in method).';
    case 'auth/account-exists-with-different-credential':
      return 'An account with this email already exists using a different sign-in method. Sign in with the method you used originally.';
    case 'auth/credential-already-in-use':
      return 'Those credentials are already linked to another student account.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Contact support if you think this is an error.';
    case 'auth/user-token-expired':
      return 'Your authentication session expired. Please sign in again.';
    case 'auth/requires-recent-login':
      return 'For security, please sign out and sign back in before completing this action.';
    case 'auth/too-many-requests':
      return 'Too many attempts in a short time. Please wait a few minutes before trying again.';
    case 'auth/network-request-failed':
      return 'Unable to reach Firebase Authentication. Check your internet connection and try again.';
    case 'auth/expired-action-code':
      return 'This verification or password reset link has expired. Request a new link and try again.';
    case 'auth/invalid-action-code':
      return 'This verification or password reset link is invalid or has already been used.';
    case 'auth/quota-exceeded':
      return 'Authentication service quota was temporarily exceeded. Please wait a moment and try again.';
    case 'auth/app-not-authorized':
    case 'auth/invalid-api-key':
      return 'Firebase Authentication configuration is invalid or restricted for this app key.';
    case 'auth/internal-error':
      return 'Authentication service encountered a temporary error. Please try again shortly.';
    default: {
      if (error instanceof Error) {
        const cleaned = stripRawFirebaseBoilerplate(error.message);
        if (cleaned && !cleaned.startsWith('{')) {
          return cleaned;
        }
      }
      return 'Unable to complete authentication request right now. Please try again.';
    }
  }
}

export async function signInWithGoogle(): Promise<User> {
  const authClient = requireAuth();
  const result = await signInWithPopup(authClient, googleAuthProvider);
  return result.user;
}

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName: string,
): Promise<User> {
  const authClient = requireAuth();
  const credential = await createUserWithEmailAndPassword(authClient, email.trim(), password);
  await updateProfile(credential.user, { displayName: displayName.trim() });
  try {
    await sendEmailVerification(credential.user);
  } catch (err) {
    console.warn('Email verification dispatch skipped:', err);
  }
  return credential.user;
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const authClient = requireAuth();
  const credential = await signInWithEmailAndPassword(authClient, email.trim(), password);
  return credential.user;
}

/**
 * Triggers Firebase password recovery without leaking whether an unrelated account exists.
 */
export async function requestPasswordRecovery(email: string): Promise<void> {
  const authClient = requireAuth();
  try {
    await sendPasswordResetEmail(authClient, email.trim());
  } catch (error) {
    const code = extractFirebaseErrorCode(error);
    // Never reveal whether an unrelated email is registered.
    if (code === 'auth/user-not-found') {
      return;
    }
    throw error;
  }
}

export async function signOutUser(): Promise<void> {
  const authClient = requireAuth();
  await signOut(authClient);
}

export async function testConnection(): Promise<boolean> {
  if (!db) {
    return false;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn(
        'Firestore connection warning: client appears offline. Verify network connection.',
      );
      return false;
    }
    return true;
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  if (error instanceof Error && parseFirestoreErrorInfo(error)) {
    throw error;
  }
  const currentUser = auth?.currentUser ?? null;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid,
      email: currentUser?.email,
      emailVerified: currentUser?.emailVerified,
      isAnonymous: currentUser?.isAnonymous,
      tenantId: currentUser?.tenantId,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function parseFirestoreErrorInfo(error: unknown): FirestoreErrorInfo | null {
  const raw = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  const trimmed = raw.trim();
  if (!trimmed.startsWith('{') || !trimmed.endsWith('}')) {
    return null;
  }
  try {
    const parsed = JSON.parse(trimmed) as Partial<FirestoreErrorInfo>;
    if (typeof parsed.error === 'string' && typeof parsed.operationType === 'string') {
      return parsed as FirestoreErrorInfo;
    }
    return null;
  } catch {
    return null;
  }
}

export function formatFirestoreError(error: unknown): string {
  const parsedInfo = parseFirestoreErrorInfo(error);
  const rawMessage =
    parsedInfo?.error ??
    (error instanceof Error ? error.message : typeof error === 'string' ? error : '');
  const code = extractFirebaseErrorCode(error).replace(/^firestore\//, '');
  const normalized = rawMessage.toLowerCase();
  const { firestoreUpgrade } = getFirebaseConsoleUrls();

  if (
    normalized.includes('free daily') ||
    normalized.includes('free tier database') ||
    normalized.includes('quota exceeded')
  ) {
    return firestoreUpgrade
      ? `Firestore daily free-tier quota exceeded. Quotas reset daily at midnight Pacific (see Spark Enterprise limits at https://firebase.google.com/pricing#cloud-firestore), or upgrade your database at ${firestoreUpgrade}.`
      : 'Firestore daily free-tier quota exceeded. Quotas reset daily at midnight Pacific (see Spark Enterprise limits at https://firebase.google.com/pricing#cloud-firestore).';
  }

  if (
    code === 'permission-denied' ||
    normalized.includes('missing or insufficient permissions') ||
    normalized.includes('permission-denied')
  ) {
    return 'Permission denied while accessing your student data. Make sure you are signed in with the account that owns this profile, or refresh your session.';
  }

  if (
    code === 'unavailable' ||
    normalized.includes('the client is offline') ||
    normalized.includes('unavailable')
  ) {
    return 'Cloud Firestore is currently unreachable because you appear offline. Check your internet connection and retry.';
  }

  if (code === 'unauthenticated' || normalized.includes('unauthenticated')) {
    return 'Your authentication session is missing or expired. Please sign in again to continue.';
  }

  if (code === 'not-found' || normalized.includes('not-found')) {
    return 'The requested student record could not be found in Firestore.';
  }

  if (code === 'already-exists' || normalized.includes('already-exists')) {
    return 'This record already exists and could not be created again.';
  }

  if (code === 'deadline-exceeded' || normalized.includes('deadline-exceeded')) {
    return 'The database request timed out. Please check your connection and try again.';
  }

  if (code === 'cancelled' || code === 'aborted') {
    return 'The database operation was interrupted before completing. Please try again.';
  }

  if (code === 'invalid-argument' || normalized.includes('invalid-argument')) {
    return 'Some submitted values did not match the expected Firestore format. Review your inputs and try again.';
  }

  if (code === 'failed-precondition' || normalized.includes('failed-precondition')) {
    return 'Firestore could not complete this request because a database precondition or index is not ready yet.';
  }

  if (code === 'resource-exhausted' || normalized.includes('resource-exhausted')) {
    return 'Firestore request capacity has been temporarily exceeded. Please wait a moment and try again.';
  }

  if (code === 'data-loss' || code === 'internal' || code === 'unknown') {
    return 'Cloud Firestore encountered a temporary service error. Please try again shortly.';
  }

  const cleaned = stripRawFirebaseBoilerplate(rawMessage);
  if (cleaned && !cleaned.startsWith('{')) {
    return cleaned;
  }

  return 'Unable to complete the Firestore request right now. Please try again.';
}

export function formatAppError(error: unknown): string {
  if (error instanceof ZodError) {
    const messages = error.issues.map((issue) => issue.message).filter(Boolean);
    return messages.length > 0
      ? messages.join(' ')
      : 'One or more inputs are invalid. Please review and try again.';
  }

  const code = extractFirebaseErrorCode(error);
  if (code.startsWith('auth/')) {
    return formatAuthError(error);
  }

  const firestoreInfo = parseFirestoreErrorInfo(error);
  if (
    firestoreInfo ||
    code.startsWith('firestore/') ||
    code === 'permission-denied' ||
    code === 'unavailable' ||
    code === 'resource-exhausted'
  ) {
    return formatFirestoreError(error);
  }

  const rawMessage =
    error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  const lower = rawMessage.toLowerCase();

  if (
    lower.includes('missing or insufficient permissions') ||
    lower.includes('the client is offline') ||
    lower.includes('quota exceeded') ||
    lower.includes('free daily')
  ) {
    return formatFirestoreError(error);
  }

  if (lower.includes('failed to fetch') || lower.includes('networkerror')) {
    return 'Network connection error. Check your internet connection and try again.';
  }

  const cleaned = stripRawFirebaseBoilerplate(rawMessage);
  if (cleaned && !cleaned.startsWith('{')) {
    return cleaned;
  }

  return 'An unexpected error occurred. Please try again.';
}
