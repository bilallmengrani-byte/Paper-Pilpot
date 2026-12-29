# PaperPilot Firestore Security Specification

## 1. Data Invariants

1. **Profile Ownership:** Every `/profiles/{userId}` document belongs exclusively to the Firebase Auth user whose `request.auth.uid == userId` and `data.userId == request.auth.uid`. No user may list, read, create, update, or delete another user's profile.
2. **Data Minimisation:** `/profiles/{userId}` never stores passwords, email addresses, phone numbers, dates of birth, or physical locations. It stores only non-sensitive academic preparation preferences (`displayName`, `board`, `qualification`, `timezone`, `dailyGoalMinutes`).
3. **Immutable Ownership & Timestamps:** On any `update`, `userId` and `createdAt` must remain equal to `existing().userId` and `existing().createdAt`. `createdAt` and `updatedAt` must equal `request.time` on `create` (and `updatedAt == request.time` on `update`).
4. **Strict Key Allowlists:** Every document write validates `hasAll(...)` and `hasOnly(...)` (on `create`) and `affectedKeys().hasOnly(...)` (on `update`) to reject shadow/ghost fields such as `role`, `isAdmin`, or `email`.
5. **Group Privacy:** Study groups (`/groups/{groupId}`) default to `private`/`invite_only` visibility and prohibit unauthenticated reads or blanket directory listing of members.
6. **Academic Relational Integrity:** Every `/syllabuses/{syllabusId}` document must belong to an existing `/subjects/{subjectId}` owned by the same user with identical `board` and `qualification`. Every `/topics/{topicId}` must reference a valid `/syllabuses/{syllabusId}` and matching `subjectId`, and any `parentTopicId` must reference a different topic in the same syllabus. Every `/user_subjects/{id}` must match its referenced subject's `board`/`qualification` and (when selected) a syllabus belonging to that subject.
7. **Central Repository Admin RBAC & Public Isolation:** Central catalogue collections (`/catalogue_qualifications`, `/catalogue_subjects`, `/catalogue_syllabuses`, `/exam_sessions`, `/paper_components`, `/resource_sources`, `/repository_resources`) and `/admins` may only be written by verified administrators (`request.auth.token.email_verified == true && request.auth.token.email == 'bilalmengrani6@gmail.com'` or an existing `/admins/{request.auth.uid}` record). Regular authenticated students can read/list only active catalogue records (`isActive == true`) and non-restricted repository entries (`isPublicCatalog == true`, enforced as `accessPermission != 'restricted_private'`).
8. **Official Cambridge Domain Integrity:** Any `/repository_resources/{id}` document with `providerType == 'official_cambridge'` and a `sourceUrl` must point strictly to `cambridgeinternational.org` (or a subdomain thereof), blocking spoofed third-party links labelled as Official Cambridge.
9. **Attempt Finite-State Terminal Locking:** Every `/attempts/{attemptId}` document belongs exclusively to `userId == request.auth.uid`, must be created with `status == 'in_progress'`, and may only transition while `existing().status in ['in_progress', 'paused']`. Once an attempt reaches `submitted`, only the explicit student-entered score summary fields (`score`, `totalMarks`, `scoreIsStudentEntered`, `updatedAt`) may be updated; once `abandoned`, zero updates are permitted.
10. **Answer Ownership & Active-Parent Lock:** Every `/answers/{answerId}` document belongs exclusively to `userId == request.auth.uid` and must reference an existing `/attempts/{attemptId}` owned by the same user whose committed status is `in_progress` or `paused`. Writes or deletes to answers of another user's attempt or a submitted/abandoned attempt are rejected.
11. **Manual Score Integrity:** Every `/scores/{scoreId}` document belongs exclusively to `userId == request.auth.uid`, references an existing `submitted` attempt owned by that user, strictly enforces `0 <= awardedMarks <= totalMarks <= 500` and `0 <= percentage <= 100`, and explicitly locks `markingMethod == 'manual_student'` and `isStudentEntered == true`.

## 2. Adversarial "Dirty Dozen+" Payloads

Every payload below must be rejected (`PERMISSION_DENIED`) by `firestore.rules`:

1. **Unauthenticated profile read:** `GET /profiles/uid_alice` with `request.auth == null`.
2. **Cross-user profile read:** `GET /profiles/uid_alice` authenticated as `uid_bob`.
3. **Profile collection scraping (`list`):** `LIST /profiles` authenticated as `uid_bob`.
4. **Identity spoofing on create:** `CREATE /profiles/uid_bob` with `{ userId: "uid_alice", ... }` authenticated as `uid_bob`.
5. **Shadow field injection on create:** `CREATE /profiles/uid_bob` including `{ ..., isAdmin: true }`.
6. **Shadow field injection on update:** `UPDATE /profiles/uid_bob` modifying `displayName` alongside `{ role: "owner" }`.
7. **Immutable owner mutation on update:** `UPDATE /profiles/uid_bob` attempting `{ userId: "uid_alice" }`.
8. **Client-forged timestamp on create:** `CREATE /profiles/uid_bob` with `createdAt: "2020-01-01T00:00:00Z"` instead of server `request.time`.
9. **Path ID poisoning:** `CREATE /profiles/../../admin` or `> 128` character ID.
10. **String size / Denial-of-Wallet attack:** `UPDATE /profiles/uid_bob` with a 5,000-character `displayName`.
11. **Out-of-range numeric value:** `UPDATE /profiles/uid_bob` with `dailyGoalMinutes: 99999` or `-10`.
12. **Cross-user or mismatched academic relation:** `CREATE /user_subjects/us_1` referencing a `syllabusId` belonging to a different subject or user, or `LIST /subjects` / `UPDATE /topics/{id}` across users.
13. **Unsafe external URL scheme or unowned resource link:** `CREATE /resources/res_1` with `externalUrl: "javascript:alert(1)"` or `CREATE /resource_bookmarks/bm_1` pointing to another student's `resourceId` or `resource_collection_items` linking across accounts.
14. **Non-admin repository write / privilege escalation:** `CREATE /admins/uid_bob`, `CREATE /catalogue_subjects/sub_1`, or `CREATE /repository_resources/repo_1` executed by a standard student or unverified email claim.
15. **Restricted repository item leak:** `GET` or `LIST /repository_resources` returning `accessPermission == 'restricted_private'` or `isPublicCatalog == false` to a non-admin student.
16. **Official Cambridge domain spoofing:** `CREATE /repository_resources/repo_1` by an admin with `providerType == 'official_cambridge'` and `sourceUrl: "https://example.com/paper.pdf"`.
17. **Search token / array flooding:** `CREATE /repository_resources/repo_1` with `searchTokens` containing > 20 entries or empty/oversized strings.
18. **Cross-user attempt/answer/score access:** `GET`, `LIST`, `UPDATE`, or `DELETE` on `/attempts/{id}`, `/answers/{id}`, or `/scores/{id}` belonging to another student.
19. **Editing a submitted or abandoned attempt:** `UPDATE /attempts/{id}` changing `status` back to `in_progress`, or modifying `elapsedSeconds` / `answeredCount` after `submitted` or `abandoned`.
20. **Modifying answers after submission/abandonment:** `CREATE`, `UPDATE`, or `DELETE /answers/{id}` pointing to an attempt whose status is `submitted` or `abandoned`.
21. **Creating an attempt in a terminal state:** `CREATE /attempts/{id}` with `status: "submitted"` or pre-populated `score`.
22. **Invalid manual score bounds:** `CREATE /scores/{id}` with `awardedMarks > totalMarks`, negative marks, or `totalMarks > 500`.
23. **Forged marking method:** `CREATE /scores/{id}` with `markingMethod: "official_cambridge"` or `isStudentEntered: false`, or attached to a non-submitted attempt.
