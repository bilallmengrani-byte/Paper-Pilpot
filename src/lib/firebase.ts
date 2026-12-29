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

export function formatAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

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
    case 'auth/popup-closed-by-user':
      return 'Sign-in window was closed before completing.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment before trying again.';
    case 'auth/operation-not-allowed':
      return 'Email/password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method). Use Google Sign-In or enable Email/Password in your Firebase Console.';
    default:
      return error instanceof Error
        ? error.message
        : 'Unable to complete authentication request right now.';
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
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';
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
