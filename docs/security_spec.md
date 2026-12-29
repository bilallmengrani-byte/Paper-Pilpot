# PaperPilot Firestore Security Specification

## 1. Data Invariants

1. **Profile Ownership:** Every `/profiles/{userId}` document belongs exclusively to the Firebase Auth user whose `request.auth.uid == userId` and `data.userId == request.auth.uid`. No user may list, read, create, update, or delete another user's profile.
2. **Data Minimisation:** `/profiles/{userId}` never stores passwords, email addresses, phone numbers, dates of birth, or physical locations. It stores only non-sensitive academic preparation preferences (`displayName`, `board`, `qualification`, `timezone`, `dailyGoalMinutes`).
3. **Immutable Ownership & Timestamps:** On any `update`, `userId` and `createdAt` must remain equal to `existing().userId` and `existing().createdAt`. `createdAt` and `updatedAt` must equal `request.time` on `create` (and `updatedAt == request.time` on `update`).
4. **Strict Key Allowlists:** Every document write validates `hasAll(...)` and `hasOnly(...)` (on `create`) and `affectedKeys().hasOnly(...)` (on `update`) to reject shadow/ghost fields such as `role`, `isAdmin`, or `email`.
5. **Group Privacy:** Study groups (`/groups/{groupId}`) default to `private`/`invite_only` visibility and prohibit unauthenticated reads or blanket directory listing of members.

## 2. Adversarial "Dirty Dozen" Payloads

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
12. **Cross-user attempt/mistake/subject read:** `LIST /mistakes` or `GET /attempts/{id}` where `resource.data.userId != request.auth.uid`.
