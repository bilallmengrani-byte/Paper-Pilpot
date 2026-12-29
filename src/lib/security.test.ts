import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  formatAppError,
  formatAuthError,
  formatFirestoreError,
  getFirebaseConsoleUrls,
  validateFirebaseConfig,
} from './firebase';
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
    const invalidCred = formatAuthError({ code: 'auth/invalid-credential' });
    expect(notFound).toBe(wrongPass);
    expect(invalidCred).toBe(wrongPass);
  });

  it('provides actionable guidance and Console URL for every common Auth error', () => {
    const { authProviders, authSettings } = getFirebaseConsoleUrls();

    const opNotAllowed = formatAuthError({ code: 'auth/operation-not-allowed' });
    expect(opNotAllowed).toContain('Google Sign-In');
    expect(opNotAllowed).toContain(authProviders);

    const unauthorizedDomain = formatAuthError({ code: 'auth/unauthorized-domain' });
    expect(unauthorizedDomain).toContain('Authorized domains');
    expect(unauthorizedDomain).toContain(authSettings);

    expect(formatAuthError({ code: 'auth/popup-blocked' })).toContain('blocked');
    expect(formatAuthError({ code: 'auth/popup-closed-by-user' })).toContain('closed');
    expect(formatAuthError({ code: 'auth/cancelled-popup-request' })).toContain('interrupted');
    expect(formatAuthError({ code: 'auth/network-request-failed' })).toContain(
      'internet connection',
    );
    expect(formatAuthError({ code: 'auth/account-exists-with-different-credential' })).toContain(
      'different sign-in method',
    );
    expect(formatAuthError({ code: 'auth/user-disabled' })).toContain('disabled');
    expect(formatAuthError({ code: 'auth/requires-recent-login' })).toContain('sign out');
    expect(formatAuthError({ code: 'auth/expired-action-code' })).toContain('expired');
    expect(formatAuthError({ code: 'auth/invalid-action-code' })).toContain('invalid');
    expect(formatAuthError({ code: 'auth/too-many-requests' })).toContain('Too many attempts');

    // Extracts auth/* code from raw Firebase Error string when .code is missing
    const rawError = new Error('Firebase: Error (auth/popup-blocked).');
    expect(formatAppError(rawError)).toContain('blocked');
  });

  it('unwraps structured FirestoreErrorInfo JSON into clean human-readable messages', () => {
    const { firestoreUpgrade } = getFirebaseConsoleUrls();

    const permissionError = new Error(
      JSON.stringify({
        error: '7 PERMISSION_DENIED: Missing or insufficient permissions.',
        operationType: 'get',
        path: 'profiles/uid_1',
        authInfo: { userId: 'uid_1' },
      }),
    );
    const permissionMsg = formatAppError(permissionError);
    expect(permissionMsg).toContain('Permission denied');
    expect(permissionMsg).not.toContain('{');

    const offlineError = new Error(
      JSON.stringify({
        error: 'Failed to get document because the client is offline.',
        operationType: 'get',
        path: 'profiles/uid_1',
        authInfo: {},
      }),
    );
    expect(formatFirestoreError(offlineError)).toContain('offline');

    const quotaError = new Error(
      JSON.stringify({
        error:
          "Quota exceeded for quota metric 'Free daily read units per project (free tier database)'.",
        operationType: 'get',
        path: 'profiles/uid_1',
        authInfo: {},
      }),
    );
    const quotaMsg = formatAppError(quotaError);
    expect(quotaMsg).toContain('midnight Pacific');
    expect(quotaMsg).toContain(firestoreUpgrade);
  });

  it('formats Zod validation and unknown errors cleanly without dumping JSON', () => {
    const parsed = z.object({ email: z.string().email('Enter a valid student email.') }).safeParse({
      email: 'not-an-email',
    });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(formatAppError(parsed.error)).toBe('Enter a valid student email.');
    }
    expect(formatAppError(null)).toBe('An unexpected error occurred. Please try again.');
    expect(formatAppError({ unexpected: true })).toBe(
      'An unexpected error occurred. Please try again.',
    );
    expect(formatAppError(new Error('{"unexpected":true}'))).toBe(
      'An unexpected error occurred. Please try again.',
    );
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
    expect(parsed?.onboardingCompleted).toBe(false);
    expect(parsed?.onboardingStep).toBe(1);

    const onboarded = parseProfileDocument(
      {
        userId: 'uid_12345',
        displayName: 'Bilal',
        board: 'Cambridge International',
        qualification: 'O-Level',
        timezone: 'UTC',
        dailyGoalMinutes: 60,
        onboardingCompleted: true,
        onboardingStep: 6,
        createdAt: '2026-12-29T00:00:00.000Z',
        updatedAt: '2026-12-29T00:00:00.000Z',
      },
      'uid_12345',
    );
    expect(onboarded?.onboardingCompleted).toBe(true);
    expect(onboarded?.onboardingStep).toBe(6);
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

  it('enforces owner isolation and board/qualification/syllabus/parent invariants for academic collections in firestore.rules', () => {
    const rulesPath = path.resolve(import.meta.dirname, '../../firestore.rules');
    const rules = fs.readFileSync(rulesPath, 'utf8');

    expect(rules).toContain('match /subjects/{subjectId}');
    expect(rules).toContain('match /syllabuses/{syllabusId}');
    expect(rules).toContain('match /topics/{topicId}');
    expect(rules).toContain('match /user_subjects/{subjectId}');

    expect(rules).toContain('function isValidSubject(data)');
    expect(rules).toContain('function isValidSyllabus(data)');
    expect(rules).toContain('function syllabusMatchesSubject(data)');
    expect(rules).toContain('function isValidTopic(data)');
    expect(rules).toContain('function topicMatchesSyllabusAndParent(data, topicId)');
    expect(rules).toContain('function isValidUserSubject(data)');
    expect(rules).toContain('function userSubjectMatchesRelations(data)');

    expect(rules).toContain('data.parentTopicId != topicId');
    expect(rules).toContain('data.depth <= 5');
    expect(rules).toContain('incoming().board == existing().board');
    expect(rules).toContain('incoming().qualification == existing().qualification');
  });

  it('enforces owner isolation, URL scheme safety, and relation integrity for resource library collections in firestore.rules', () => {
    const rulesPath = path.resolve(import.meta.dirname, '../../firestore.rules');
    const rules = fs.readFileSync(rulesPath, 'utf8');

    expect(rules).toContain('match /resources/{resourceId}');
    expect(rules).toContain('match /resource_bookmarks/{bookmarkId}');
    expect(rules).toContain('match /resource_collections/{collectionId}');
    expect(rules).toContain('match /resource_collection_items/{itemId}');
    expect(rules).toContain('match /resource_activity/{activityId}');

    expect(rules).toContain('function isValidResource(data)');
    expect(rules).toContain('function resourceMatchesRelations(data)');
    expect(rules).toContain('function isValidResourceBookmark(data)');
    expect(rules).toContain('function isValidResourceCollection(data)');
    expect(rules).toContain('function isValidResourceCollectionItem(data)');
    expect(rules).toContain('function collectionItemMatchesRelations(data)');
    expect(rules).toContain('function isValidResourceActivity(data)');

    expect(rules).toContain('^https?://[^/@\\\\s]+(/.*)?$');
    expect(rules).toContain(
      'allow list: if isSignedIn() && resource.data.userId == request.auth.uid;',
    );
  });

  it('enforces admin RBAC, official Cambridge domain validation, and public-only listing for central repository collections', () => {
    const rulesPath = path.resolve(import.meta.dirname, '../../firestore.rules');
    const rules = fs.readFileSync(rulesPath, 'utf8');

    expect(rules).toContain('function isAdmin()');
    expect(rules).toContain(
      "request.auth.token.email_verified == true && request.auth.token.email == 'bilalmengrani6@gmail.com'",
    );
    expect(rules).toContain('match /admins/{userId}');
    expect(rules).toContain('match /catalogue_qualifications/{qualificationId}');
    expect(rules).toContain('match /catalogue_subjects/{subjectId}');
    expect(rules).toContain('match /catalogue_syllabuses/{syllabusId}');
    expect(rules).toContain('match /exam_sessions/{sessionId}');
    expect(rules).toContain('match /paper_components/{componentId}');
    expect(rules).toContain('match /resource_sources/{sourceId}');
    expect(rules).toContain('match /repository_resources/{resourceId}');

    expect(rules).toContain('isValidQualification(q)');
    expect(rules).toContain("['IGCSE', 'O-Level', 'AS-Level', 'A-Level']");
    expect(rules).toContain(
      "data.isPublicCatalog == (data.accessPermission != 'restricted_private')",
    );
    expect(rules).toContain(
      'allow list: if isSignedIn() && (resource.data.isPublicCatalog == true || isAdmin());',
    );
    expect(rules).toContain('cambridgeinternational\\\\.org');
    expect(rules).toContain('data.searchTokens.size() <= 20');
  });

  it('enforces terminal attempt locking, active-parent answer locks, and manual_student score bounds in firestore.rules', () => {
    const rulesPath = path.resolve(import.meta.dirname, '../../firestore.rules');
    const rules = fs.readFileSync(rulesPath, 'utf8');

    expect(rules).toContain('match /attempts/{attemptId}');
    expect(rules).toContain('match /answers/{answerId}');
    expect(rules).toContain('match /scores/{scoreId}');

    expect(rules).toContain('function isValidAttempt(data)');
    expect(rules).toContain('function isValidAnswer(data)');
    expect(rules).toContain('function parentAttemptIsActiveOwned(attemptId)');
    expect(rules).toContain('function isValidScore(data)');
    expect(rules).toContain('function parentAttemptIsSubmittedOwned(attemptId)');

    expect(rules).toContain("incoming().status == 'in_progress'");
    expect(rules).toContain("existing().status in ['in_progress', 'paused']");
    expect(rules).toContain("data.markingMethod == 'manual_student'");
    expect(rules).toContain('data.isStudentEntered == true');
    expect(rules).toContain('data.awardedMarks <= data.totalMarks');
    expect(rules).toContain('data.answeredCount <= data.questionCount');
  });
});
