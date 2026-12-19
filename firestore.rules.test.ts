import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const PROJECT_ID = 'demo-eisenhower-planning';

let testEnv: RulesTestEnvironment;

function validTask(overrides: Record<string, unknown> = {}) {
  return {
    title: 'Ship step 1.2',
    quadrant: 'doFirst',
    rank: 'a0',
    boardRank: 'a0',
    statusId: null,
    labelIds: [],
    goalId: null,
    description: '',
    dueDate: null,
    delegatedTo: null,
    completedAt: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    source: 'app',
    ...overrides,
  };
}

beforeAll(async () => {
  const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST;
  const [host, portStr] = emulatorHost ? emulatorHost.split(':') : ['127.0.0.1', '8080'];

  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: readFileSync('firestore.rules', 'utf8'),
      host,
      port: Number(portStr),
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

afterAll(async () => {
  await testEnv.cleanup();
});

describe('firestore.rules — users/{uid}/tasks/{taskId}', () => {
  it('denies unauthenticated reads, queries, and writes', async () => {
    const db = testEnv.unauthenticatedContext().firestore();
    const ref = doc(db, 'users/alice/tasks/t1');
    await assertFails(getDoc(ref));
    await assertFails(getDocs(collection(db, 'users/alice/tasks')));
    await assertFails(setDoc(ref, validTask()));
  });

  it('allows the owner to create, read, query open tasks, update, complete, and delete', async () => {
    const db = testEnv.authenticatedContext('alice').firestore();
    const ref = doc(db, 'users/alice/tasks/t1');

    await assertSucceeds(
      setDoc(
        ref,
        validTask({
          description: 'Review notes',
          dueDate: '2026-12-20',
          labelIds: ['l1'],
          delegatedTo: { email: 'bob@example.com', at: Timestamp.now() },
        }),
      ),
    );
    await assertSucceeds(getDoc(ref));
    await assertSucceeds(
      getDocs(query(collection(db, 'users/alice/tasks'), where('completedAt', '==', null))),
    );
    await assertSucceeds(
      getDocs(
        query(
          collection(db, 'users/alice/tasks'),
          where('quadrant', '==', 'doFirst'),
          where('completedAt', '!=', null),
          orderBy('completedAt', 'desc'),
          limit(10),
        ),
      ),
    );
    await assertSucceeds(
      updateDoc(ref, {
        title: 'Renamed task',
        quadrant: 'schedule',
        rank: 'a1',
        updatedAt: serverTimestamp(),
      }),
    );
    await assertSucceeds(
      updateDoc(ref, {
        completedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
    await assertSucceeds(deleteDoc(ref));
  });

  it('prevents user B from reading, listing, creating, updating, or deleting user A tasks', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users/alice/tasks/t1'), validTask());
    });

    const bobDb = testEnv.authenticatedContext('bob').firestore();
    const aliceRef = doc(bobDb, 'users/alice/tasks/t1');
    const bobNewRef = doc(bobDb, 'users/alice/tasks/t2');

    await assertFails(getDoc(aliceRef));
    await assertFails(getDocs(collection(bobDb, 'users/alice/tasks')));
    await assertFails(
      getDocs(query(collection(bobDb, 'users/alice/tasks'), where('completedAt', '==', null))),
    );
    await assertFails(setDoc(bobNewRef, validTask()));
    await assertFails(updateDoc(aliceRef, { title: 'Hijack', updatedAt: serverTimestamp() }));
    await assertFails(deleteDoc(aliceRef));
  });

  it('rejects invalid task creates (bad title, quadrant, source, extra field, dueDate, delegation)', async () => {
    const db = testEnv.authenticatedContext('alice').firestore();
    await assertFails(setDoc(doc(db, 'users/alice/tasks/e1'), validTask({ title: '' })));
    await assertFails(
      setDoc(doc(db, 'users/alice/tasks/e2'), validTask({ title: 'x'.repeat(501) })),
    );
    await assertFails(setDoc(doc(db, 'users/alice/tasks/e3'), validTask({ quadrant: 'other' })));
    await assertFails(setDoc(doc(db, 'users/alice/tasks/e4'), validTask({ source: 'api' })));
    await assertFails(setDoc(doc(db, 'users/alice/tasks/e5'), validTask({ isAdmin: true })));
    await assertFails(setDoc(doc(db, 'users/alice/tasks/e6'), validTask({ dueDate: '12/18/26' })));
    await assertFails(
      setDoc(
        doc(db, 'users/alice/tasks/e7'),
        validTask({ delegatedTo: { email: 'not-an-email', at: Timestamp.now() } }),
      ),
    );
    await assertFails(
      setDoc(doc(db, 'users/alice/tasks/e8'), validTask({ createdAt: Timestamp.fromMillis(1000) })),
    );
  });

  it('rejects invalid task updates (immutable fields, oversized description, extra fields, bad type)', async () => {
    const db = testEnv.authenticatedContext('alice').firestore();
    const ref = doc(db, 'users/alice/tasks/t1');
    await assertSucceeds(setDoc(ref, validTask()));

    await assertFails(
      updateDoc(ref, { createdAt: Timestamp.fromMillis(1000), updatedAt: serverTimestamp() }),
    );
    await assertFails(updateDoc(ref, { source: 'api', updatedAt: serverTimestamp() }));
    await assertFails(
      updateDoc(ref, { description: 'x'.repeat(20_001), updatedAt: serverTimestamp() }),
    );
    await assertFails(updateDoc(ref, { extra: 'bad', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(ref, { title: 123, updatedAt: serverTimestamp() }));
    await assertFails(
      updateDoc(ref, { title: 'No timestamp', updatedAt: Timestamp.fromMillis(1000) }),
    );
  });

  it('denies client access to entitlements, apiTokens, and users root docs', async () => {
    const db = testEnv.authenticatedContext('alice').firestore();
    await assertFails(getDoc(doc(db, 'entitlements/alice')));
    await assertFails(setDoc(doc(db, 'entitlements/alice'), { plan: 'president' }));
    await assertFails(getDoc(doc(db, 'apiTokens/abc')));
    await assertFails(setDoc(doc(db, 'users/alice'), { displayName: 'Alice' }));
  });
});
