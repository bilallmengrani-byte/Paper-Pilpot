import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import type { Profile, ProfileUpdatePayload } from '@paperpilot/shared';
import { auth, firebaseConfigValidation, signOutUser, testConnection } from './firebase';
import { ensureProfile, updateProfilePreferences } from './profiles';

interface AuthContextValue {
  user: FirebaseUser | null;
  profile: Profile | null;
  authReady: boolean;
  profileLoading: boolean;
  profileError: string | null;
  configError: string | null;
  dbConnected: boolean | null;
  saveProfile: (input: ProfileUpdatePayload) => Promise<Profile>;
  reloadProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(!auth);
  const [profileLoading, setProfileLoading] = useState<boolean>(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [dbConnected, setDbConnected] = useState<boolean | null>(null);

  const loadUserProfile = useCallback(async (activeUser: FirebaseUser | null) => {
    if (!activeUser) {
      setProfile(null);
      setProfileError(null);
      setProfileLoading(false);
      return;
    }

    setProfileLoading(true);
    setProfileError(null);
    try {
      const ensured = await ensureProfile(activeUser);
      setProfile(ensured);
    } catch (error) {
      setProfileError(
        error instanceof Error ? error.message : 'Unable to load your student profile.',
      );
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    testConnection().then((connected) => {
      setDbConnected(connected);
    });

    if (!auth) {
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      void loadUserProfile(nextUser);
    });

    return () => unsubscribe();
  }, [loadUserProfile]);

  const saveProfile = useCallback(
    async (input: ProfileUpdatePayload): Promise<Profile> => {
      if (!user) {
        throw new Error('You must be signed in to update your profile.');
      }
      const updated = await updateProfilePreferences(user.uid, input);
      setProfile(updated);
      return updated;
    },
    [user],
  );

  const reloadProfile = useCallback(async () => {
    await loadUserProfile(user);
  }, [loadUserProfile, user]);

  const handleSignOut = useCallback(async () => {
    await signOutUser();
    setProfile(null);
    setProfileError(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      profile,
      authReady,
      profileLoading,
      profileError,
      configError: firebaseConfigValidation.error,
      dbConnected,
      saveProfile,
      reloadProfile,
      signOut: handleSignOut,
    }),
    [
      user,
      profile,
      authReady,
      profileLoading,
      profileError,
      dbConnected,
      saveProfile,
      reloadProfile,
      handleSignOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return context;
}
