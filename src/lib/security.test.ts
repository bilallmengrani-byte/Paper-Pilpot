import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { formatAuthError, validateFirebaseConfig } from './firebase';
import { parseProfileDocument } from './profiles';

describe('Firebase configuration & error handling', () => {
  it('detects missing Firebase configuration values cleanly', () => {
    const result = validateFirebaseConfig({ projectId: 'demo' });
    expect(result.ok).toBe(false);
    expect(result.error).toContain('Firebase configuration is incomplete or invalid');
  });

  it('never leaks account existence in sign-in error messages', () => {
    const notFound = formatAuthError({ code: 'auth/user-not-found' });
    const wrongPass = formatAuthError({ code: 'auth/wrong-password' });
    expect(notFound).toBe(wrongPass);
  });

  it('provides actionable guidance if Email/Password provider is not yet enabled', () => {
    const message = formatAuthError({ code: 'auth/operation-not-allowed' });
    expect(message).toContain('Firebase Console');
  });
});

describe('Profile document parsing & Firestore rules ownership invariants', () => {
  it('parses valid Firestore profile documents', () => {
    const parsed = parseProfileDocument(
      {
        userId: 'uid_12345',
        displayName: 'Bilal',
        board: 'Cambridge International',
        qualification: 'IGCSE',
        timezone: 'UTC',
        dailyGoalMinutes: 45,
        createdAt: '2026-12-29T00:00:00.000Z',
        updatedAt: '2026-12-29T00:00:00.000Z',
      },
      'uid_12345',
    );
    expect(parsed?.displayName).toBe('Bilal');
  });

  it('enforces strict owner-only access and non-listable profiles in firestore.rules', () => {
    const rulesPath = path.resolve(import.meta.dirname, '../../firestore.rules');
    const rules = fs.readFileSync(rulesPath, 'utf8');

    expect(rules).toContain('allow read, write: if false;');
    expect(rules).toContain('match /profiles/{userId}');
    expect(rules).toContain('allow get: if isOwner(userId)');
    expect(rules).toContain('allow list: if false;');
    expect(rules).toContain('incoming().userId == existing().userId');
    expect(rules).toContain('incoming().createdAt == existing().createdAt');
    expect(rules).toContain('incoming().updatedAt == request.time');
    expect(rules).toContain('affectedKeys().hasOnly([');
  });
});
