export interface MobileFirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
  firestoreDatabaseId: string;
  storageBucket: string;
  messagingSenderId: string;
}

export interface MobileEnvValidationResult {
  ok: boolean;
  config: MobileFirebaseConfig | null;
  missingKeys: string[];
}

const REQUIRED_KEYS = [
  'EXPO_PUBLIC_FIREBASE_API_KEY',
  'EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN',
  'EXPO_PUBLIC_FIREBASE_PROJECT_ID',
  'EXPO_PUBLIC_FIREBASE_APP_ID',
  'EXPO_PUBLIC_FIREBASE_DATABASE_ID',
] as const;

export function validateMobileEnv(
  env: Record<string, string | undefined> = process.env,
): MobileEnvValidationResult {
  const missingKeys = REQUIRED_KEYS.filter((key) => !env[key] || env[key]?.trim() === '');

  if (missingKeys.length > 0) {
    return {
      ok: false,
      config: null,
      missingKeys: [...missingKeys],
    };
  }

  return {
    ok: true,
    config: {
      apiKey: env.EXPO_PUBLIC_FIREBASE_API_KEY!,
      authDomain: env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN!,
      projectId: env.EXPO_PUBLIC_FIREBASE_PROJECT_ID!,
      appId: env.EXPO_PUBLIC_FIREBASE_APP_ID!,
      firestoreDatabaseId: env.EXPO_PUBLIC_FIREBASE_DATABASE_ID!,
      storageBucket: env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ?? '',
      messagingSenderId: env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? '',
    },
    missingKeys: [],
  };
}
