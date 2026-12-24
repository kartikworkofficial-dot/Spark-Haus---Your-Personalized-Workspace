# Security Specification: Spark Haus Cloud Notes

## 1. Data Invariants
1. **Default Deny**: Every Firestore path outside `/users/{userId}/notes/{noteId}` is strictly denied.
2. **Strict Ownership**: Only an authenticated, email-verified user whose `request.auth.uid == userId` and `incoming().ownerId == request.auth.uid` can create, read, list, update, or delete their own notes.
3. **No Cross-User List Scraping**: `allow list` explicitly enforces `resource.data.ownerId == request.auth.uid` in addition to path-level `userId == request.auth.uid`.
4. **Path & Document ID Integrity**: Both `userId` and `noteId` must match `^[a-zA-Z0-9_\-]+$` (max 128 chars), and `incoming().id == noteId`.
5. **No Shadow Fields**: `data.keys().hasAll(...) && data.keys().hasOnly(...)` blocks any undeclared fields; updates use `affectedKeys().hasOnly(...)` inside explicit action branches.
6. **Immutability & Temporal Integrity**: `id`, `ownerId`, and `createdAt` are immutable after creation. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
7. **Volumetric Bounds**: `title` (1..200 chars), `content` (0..50000 chars), optional reference IDs (0..128 chars), `targetType` strictly in `['workspace', 'activity', 'course', 'project', 'resource']`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)

1. **Unauthenticated Read**: `GET /users/uid_alice/notes/note_1` with `auth = null`.
2. **Unauthenticated Write**: `CREATE /users/uid_alice/notes/note_1` with `auth = null`.
3. **Unverified Email Spoof**: `CREATE /users/uid_alice/notes/note_1` with `auth = { uid: 'uid_alice', token: { email_verified: false } }`.
4. **Cross-User Read**: `GET /users/uid_alice/notes/note_1` as `uid_bob` (`email_verified: true`).
5. **Cross-User List**: `LIST /users/uid_alice/notes` as `uid_bob` (`email_verified: true`).
6. **OwnerId Spoofing on Create**: `CREATE /users/uid_alice/notes/note_1` as `uid_alice` with `{ ownerId: 'uid_bob', ... }`.
7. **Shadow Field Injection**: `CREATE /users/uid_alice/notes/note_1` as `uid_alice` with extra `{ isAdmin: true }`.
8. **Path ID Poisoning**: `CREATE /users/uid_alice/notes/invalid$id!` or `noteId` > 128 chars.
9. **ID Mismatch**: `CREATE /users/uid_alice/notes/note_1` with `{ id: 'note_2', ... }`.
10. **Forged Server Timestamp**: `CREATE /users/uid_alice/notes/note_1` with `{ createdAt: '2020-01-01T00:00:00Z' }` instead of `request.time`.
11. **Immutable Owner Mutation on Update**: `UPDATE /users/uid_alice/notes/note_1` changing `ownerId` or `createdAt`.
12. **Payload Exhaustion / Value Poisoning**: `UPDATE /users/uid_alice/notes/note_1` with `title: ""` or `content` > 50,000 chars or `targetType: "unknown"`.
