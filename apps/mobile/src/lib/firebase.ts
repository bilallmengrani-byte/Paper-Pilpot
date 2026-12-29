import AsyncStorage from '@react-native-async-storage/async-storage';
import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, getReactNativePersistence, initializeAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { validateMobileEnv } from './env';

export const mobileEnvResult = validateMobileEnv();

let mobileApp: FirebaseApp | null = null;
let mobileAuth: Auth | null = null;
let mobileDb: Firestore | null = null;

if (mobileEnvResult.ok && mobileEnvResult.config) {
  const cfg = mobileEnvResult.config;
  mobileApp = initializeApp(cfg);
  try {
    // Persists Firebase Auth session across Expo / React Native app restarts.
    mobileAuth = initializeAuth(mobileApp, {
      persistence: getReactNativePersistence(AsyncStorage),
    });
  } catch {
    mobileAuth = getAuth(mobileApp);
  }
  mobileDb = getFirestore(mobileApp, cfg.firestoreDatabaseId);
}

export { mobileApp, mobileAuth, mobileDb };
