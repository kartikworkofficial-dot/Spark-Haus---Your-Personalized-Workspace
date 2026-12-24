/**
 * Security Rules Verification Suite (Dirty Dozen Adversarial Payloads)
 * Designed for @firebase/rules-unit-testing against the local Firestore emulator.
 */

export interface DirtyDozenCase {
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    name: '1. Unauthenticated Read',
    operation: 'get',
    path: 'users/uid_alice/notes/note_1',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '2. Unauthenticated Write',
    operation: 'create',
    path: 'users/uid_alice/notes/note_1',
    auth: null,
    payload: { id: 'note_1', ownerId: 'uid_alice', title: 'Test', content: '', targetType: 'workspace' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Unverified Email Spoof',
    operation: 'create',
    path: 'users/uid_alice/notes/note_1',
    auth: { uid: 'uid_alice', email_verified: false },
    payload: { id: 'note_1', ownerId: 'uid_alice', title: 'Test', content: '', targetType: 'workspace' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '4. Cross-User Read',
    operation: 'get',
    path: 'users/uid_alice/notes/note_1',
    auth: { uid: 'uid_bob', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '5. Cross-User List',
    operation: 'list',
    path: 'users/uid_alice/notes',
    auth: { uid: 'uid_bob', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '6. OwnerId Spoofing on Create',
    operation: 'create',
    path: 'users/uid_alice/notes/note_1',
    auth: { uid: 'uid_alice', email_verified: true },
    payload: { id: 'note_1', ownerId: 'uid_bob', title: 'Spoof', content: '', targetType: 'workspace' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '7. Shadow Field Injection',
    operation: 'create',
    path: 'users/uid_alice/notes/note_1',
    auth: { uid: 'uid_alice', email_verified: true },
    payload: { id: 'note_1', ownerId: 'uid_alice', title: 'Shadow', content: '', targetType: 'workspace', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. Path ID Poisoning',
    operation: 'create',
    path: 'users/uid_alice/notes/invalid$id!',
    auth: { uid: 'uid_alice', email_verified: true },
    payload: { id: 'invalid$id!', ownerId: 'uid_alice', title: 'Bad ID', content: '', targetType: 'workspace' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '9. Document ID Mismatch',
    operation: 'create',
    path: 'users/uid_alice/notes/note_1',
    auth: { uid: 'uid_alice', email_verified: true },
    payload: { id: 'note_2', ownerId: 'uid_alice', title: 'Mismatch', content: '', targetType: 'workspace' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Forged Server Timestamp',
    operation: 'create',
    path: 'users/uid_alice/notes/note_1',
    auth: { uid: 'uid_alice', email_verified: true },
    payload: { id: 'note_1', ownerId: 'uid_alice', title: 'Forged Time', content: '', targetType: 'workspace', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Immutable Owner Mutation on Update',
    operation: 'update',
    path: 'users/uid_alice/notes/note_1',
    auth: { uid: 'uid_alice', email_verified: true },
    payload: { ownerId: 'uid_bob' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Value Poisoning (Empty Title / Invalid TargetType)',
    operation: 'update',
    path: 'users/uid_alice/notes/note_1',
    auth: { uid: 'uid_alice', email_verified: true },
    payload: { title: '', targetType: 'unknown' },
    expected: 'PERMISSION_DENIED',
  },
];
