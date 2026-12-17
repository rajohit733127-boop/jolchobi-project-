/**
 * Payload-First Security Test Specification for JolChhobi Firestore Rules.
 * Covers all 12 Dirty Dozen adversarial payloads from security_spec.md.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: {uid: string; email?: string; email_verified?: boolean} | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_SECURITY_TESTS: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated read of user profile',
    operation: 'get',
    path: '/users/uid_alice',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-user PII read attempt',
    operation: 'get',
    path: '/users/uid_alice',
    auth: {uid: 'uid_bob', email: 'bob@example.com', email_verified: true},
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Collection list scraping on /users',
    operation: 'list',
    path: '/users',
    auth: {uid: 'uid_alice', email: 'alice@example.com', email_verified: true},
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Unverified email user write blocked',
    operation: 'create',
    path: '/users/uid_unverified',
    auth: {uid: 'uid_unverified', email: 'u@example.com', email_verified: false},
    payload: {
      uid: 'uid_unverified',
      displayName: 'Unverified User',
      email: 'u@example.com',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Identity spoofing in uid field',
    operation: 'create',
    path: '/users/uid_bob',
    auth: {uid: 'uid_bob', email: 'bob@example.com', email_verified: true},
    payload: {
      uid: 'uid_alice',
      displayName: 'Bob',
      email: 'bob@example.com',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Shadow privilege escalation field (isAdmin)',
    operation: 'create',
    path: '/users/uid_alice',
    auth: {uid: 'uid_alice', email: 'alice@example.com', email_verified: true},
    payload: {
      uid: 'uid_alice',
      displayName: 'Alice',
      email: 'alice@example.com',
      isAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Missing required displayName field',
    operation: 'create',
    path: '/users/uid_alice',
    auth: {uid: 'uid_alice', email: 'alice@example.com', email_verified: true},
    payload: {
      uid: 'uid_alice',
      email: 'alice@example.com',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Oversized displayName string poisoning (> 80 chars)',
    operation: 'create',
    path: '/users/uid_alice',
    auth: {uid: 'uid_alice', email: 'alice@example.com', email_verified: true},
    payload: {
      uid: 'uid_alice',
      displayName: 'A'.repeat(200),
      email: 'alice@example.com',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Path variable ID poisoning with illegal characters',
    operation: 'create',
    path: '/users/invalid..id$with#chars',
    auth: {uid: 'invalid..id$with#chars', email: 'a@example.com', email_verified: true},
    payload: {
      uid: 'invalid..id$with#chars',
      displayName: 'Bad ID',
      email: 'a@example.com',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Client-forged createdAt timestamp instead of request.time',
    operation: 'create',
    path: '/users/uid_alice',
    auth: {uid: 'uid_alice', email: 'alice@example.com', email_verified: true},
    payload: {
      uid: 'uid_alice',
      displayName: 'Alice',
      email: 'alice@example.com',
      createdAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Immutable createdAt tampering on update',
    operation: 'update',
    path: '/users/uid_alice',
    auth: {uid: 'uid_alice', email: 'alice@example.com', email_verified: true},
    payload: {
      createdAt: '2025-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Value poisoning on preferredLanguage update',
    operation: 'update',
    path: '/users/uid_alice',
    auth: {uid: 'uid_alice', email: 'alice@example.com', email_verified: true},
    payload: {
      preferredLanguage: 'fr',
    },
    expected: 'PERMISSION_DENIED',
  },
];
