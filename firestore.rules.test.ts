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
  increment,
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
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'entitlements/alice'), { plan: 'general' });
    });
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

  it('allows owner read-only on entitlements, enforces plan gating on premium fields, and denies apiTokens', async () => {
    const aliceDb = testEnv.authenticatedContext('alice', { email_verified: false }).firestore();
    const bobDb = testEnv.authenticatedContext('bob', { email_verified: true }).firestore();
    await assertSucceeds(getDoc(doc(aliceDb, 'entitlements/alice')));
    await assertFails(getDoc(doc(bobDb, 'entitlements/alice')));
    await assertFails(setDoc(doc(aliceDb, 'entitlements/alice'), { plan: 'president' }));
    await assertFails(getDoc(doc(aliceDb, 'apiTokens/abc')));

    // Free user cannot create tasks with General/President fields.
    await assertFails(
      setDoc(doc(aliceDb, 'users/alice/tasks/free-desc'), validTask({ description: 'Secret' })),
    );
    await assertFails(
      setDoc(doc(aliceDb, 'users/alice/tasks/free-due'), validTask({ dueDate: '2026-12-20' })),
    );
    await assertFails(
      setDoc(doc(aliceDb, 'users/alice/tasks/free-status'), validTask({ statusId: 'todo' })),
    );
    await assertFails(
      setDoc(doc(aliceDb, 'users/alice/tasks/free-inbox'), validTask({ quadrant: null })),
    );

    // Free user can restore a deleted task with an old rank and completedAt: null.
    await assertSucceeds(
      setDoc(
        doc(aliceDb, 'users/alice/tasks/restored'),
        validTask({ rank: 'Zr', completedAt: null }),
      ),
    );
    // Free user cannot move an open task into the inbox (quadrant: null).
    await assertFails(
      updateDoc(doc(aliceDb, 'users/alice/tasks/restored'), {
        quadrant: null,
        updatedAt: serverTimestamp(),
      }),
    );

    // Seed a task with premium fields, then verify downgraded Free user can still rename/complete it.
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(
        doc(ctx.firestore(), 'users/alice/tasks/seeded'),
        validTask({
          description: 'Old note',
          dueDate: '2026-12-20',
          createdAt: Timestamp.now(),
          updatedAt: Timestamp.now(),
        }),
      );
    });
    const seededRef = doc(aliceDb, 'users/alice/tasks/seeded');
    await assertSucceeds(
      updateDoc(seededRef, { completedAt: serverTimestamp(), updatedAt: serverTimestamp() }),
    );
    await assertFails(
      updateDoc(seededRef, { description: 'Changed note', updatedAt: serverTimestamp() }),
    );
  });
});

describe('firestore.rules — focusSessions and stats', () => {
  it('allows owner to create/update valid focus sessions and blocks user B', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore();
    const bobDb = testEnv.authenticatedContext('bob').firestore();
    const ref = doc(aliceDb, 'users/alice/focusSessions/s1');

    await assertSucceeds(
      setDoc(ref, {
        taskId: 't1',
        startedAt: serverTimestamp(),
        plannedSec: 1500,
        actualSec: 0,
        finished: false,
      }),
    );
    await assertSucceeds(updateDoc(ref, { actualSec: 1500, finished: true }));
    await assertFails(updateDoc(ref, { taskId: 'other-task' }));
    await assertFails(getDoc(doc(bobDb, 'users/alice/focusSessions/s1')));
    await assertFails(
      setDoc(doc(aliceDb, 'users/alice/focusSessions/bad'), {
        taskId: 't1',
        startedAt: serverTimestamp(),
        plannedSec: 0,
        actualSec: -5,
        finished: false,
      }),
    );
  });

  it('allows owner to increment stats on YYYY-MM-DD keys and rejects bad keys/values', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore();
    const bobDb = testEnv.authenticatedContext('bob').firestore();
    const statsRef = doc(aliceDb, 'users/alice/stats/2026-12-18');

    await assertSucceeds(setDoc(statsRef, { focusSec: increment(1500) }, { merge: true }));
    await assertSucceeds(setDoc(statsRef, { focusSec: increment(300) }, { merge: true }));
    await assertFails(getDoc(doc(bobDb, 'users/alice/stats/2026-12-18')));
    await assertFails(deleteDoc(doc(bobDb, 'users/alice/stats/2026-12-18')));
    await assertSucceeds(deleteDoc(statsRef));
    await assertFails(setDoc(doc(aliceDb, 'users/alice/stats/not-a-date'), { focusSec: 60 }));
    await assertFails(setDoc(doc(aliceDb, 'users/alice/stats/2026-12-19'), { focusSec: -10 }));
    await assertFails(
      setDoc(doc(aliceDb, 'users/alice/stats/2026-12-20'), { focusSec: 60, extra: 1 }),
    );
  });

  it('allows owner to save valid theme settings on users/{uid} and blocks user B', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore();
    const bobDb = testEnv.authenticatedContext('bob').firestore();
    const ref = doc(aliceDb, 'users/alice');
    await assertSucceeds(setDoc(ref, { settings: { theme: 'dark' } }, { merge: true }));
    await assertSucceeds(getDoc(ref));
    await assertFails(getDoc(doc(bobDb, 'users/alice')));
    await assertFails(setDoc(ref, { settings: { theme: 'neon' } }, { merge: true }));
    await assertFails(setDoc(ref, { isAdmin: true }, { merge: true }));
    await assertFails(deleteDoc(doc(bobDb, 'users/alice')));
    await assertSucceeds(deleteDoc(ref));
  });

  it('enforces plan gating and ownership on task notes subcollection', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore();
    const bobDb = testEnv.authenticatedContext('bob').firestore();
    const noteRef = doc(aliceDb, 'users/alice/tasks/t1/notes/n1');

    // Free user denied creating note.
    await assertFails(setDoc(noteRef, { body: 'Note', createdAt: serverTimestamp() }));

    // General user allowed create/read/delete; user B denied.
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'entitlements/alice'), { plan: 'general' });
    });
    await assertSucceeds(setDoc(noteRef, { body: 'Note', createdAt: serverTimestamp() }));
    await assertSucceeds(getDoc(noteRef));
    await assertFails(getDoc(doc(bobDb, 'users/alice/tasks/t1/notes/n1')));
    await assertFails(setDoc(noteRef, { body: 'x'.repeat(5001), createdAt: serverTimestamp() }));
    await assertSucceeds(deleteDoc(noteRef));
  });

  it('enforces plan gating and validation on goals collection', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore();
    const bobDb = testEnv.authenticatedContext('bob').firestore();
    const goalRef = doc(aliceDb, 'users/alice/goals/g1');
    const validGoal = {
      title: 'Ship v2',
      description: '',
      quarter: '2026-Q4',
      rank: 'a0',
      statusId: null,
      labelIds: [],
      dueDate: null,
      completedAt: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    // Free user denied.
    await assertFails(setDoc(goalRef, validGoal));

    // General user allowed; invalid quarter and user B denied.
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'entitlements/alice'), { plan: 'general' });
    });
    await assertSucceeds(setDoc(goalRef, validGoal));
    await assertSucceeds(getDoc(goalRef));
    await assertFails(getDoc(doc(bobDb, 'users/alice/goals/g1')));
    await assertFails(
      setDoc(doc(aliceDb, 'users/alice/goals/bad'), { ...validGoal, quarter: '2026-Q9' }),
    );
    await assertSucceeds(deleteDoc(goalRef));
  });

  it('enforces President plan gating and validation on labels and statuses', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore();
    const bobDb = testEnv.authenticatedContext('bob').firestore();
    const labelRef = doc(aliceDb, 'users/alice/labels/l1');
    const statusRef = doc(aliceDb, 'users/alice/statuses/s1');

    // General user is denied creating labels/statuses (President only).
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'entitlements/alice'), { plan: 'general' });
    });
    await assertFails(setDoc(labelRef, { name: 'Work', color: '#0f766e' }));
    await assertFails(
      setDoc(statusRef, { name: 'Doing', color: '#0f766e', rank: 'a1', kind: 'doing' }),
    );

    // President user allowed; invalid color/kind and user B denied.
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'entitlements/alice'), { plan: 'president' });
    });
    await assertSucceeds(setDoc(labelRef, { name: 'Work', color: '#0f766e' }));
    await assertFails(setDoc(doc(aliceDb, 'users/alice/labels/bad'), { name: 'X', color: 'red' }));
    await assertFails(getDoc(doc(bobDb, 'users/alice/labels/l1')));
    await assertSucceeds(
      setDoc(statusRef, { name: 'Doing', color: '#0f766e', rank: 'a1', kind: 'doing' }),
    );
    await assertFails(
      setDoc(doc(aliceDb, 'users/alice/statuses/bad'), {
        name: 'Bad',
        color: '#0f766e',
        rank: 'a2',
        kind: 'nope',
      }),
    );
  });

  it('allows verified email owner to self-switch plans and blocks guests, unverified, others, invalid plans, extras, and delete', async () => {
    const verifiedDb = testEnv.authenticatedContext('carol', { email_verified: true }).firestore();
    const anonDb = testEnv
      .authenticatedContext('carol', {
        email_verified: false,
        firebase: { sign_in_provider: 'anonymous' },
      })
      .firestore();
    const unverifiedDb = testEnv
      .authenticatedContext('carol', { email_verified: false })
      .firestore();
    const otherDb = testEnv.authenticatedContext('dave', { email_verified: true }).firestore();
    const ref = doc(verifiedDb, 'entitlements/carol');

    await assertSucceeds(setDoc(ref, { plan: 'free' }));
    await assertSucceeds(setDoc(ref, { plan: 'general' }));
    await assertSucceeds(setDoc(ref, { plan: 'president' }));
    await assertFails(setDoc(doc(anonDb, 'entitlements/carol'), { plan: 'president' }));
    await assertFails(setDoc(doc(unverifiedDb, 'entitlements/carol'), { plan: 'general' }));
    await assertFails(setDoc(doc(otherDb, 'entitlements/carol'), { plan: 'free' }));
    await assertFails(setDoc(ref, { plan: 'ultra' }));
    await assertFails(setDoc(ref, { plan: 'president', source: 'hack' }));
    await assertFails(deleteDoc(ref));
  });

  it('allows owner read-only on apiTokenList and keeps apiTokens closed to clients', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore();
    const bobDb = testEnv.authenticatedContext('bob').firestore();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users/alice/apiTokenList/tok1'), {
        name: 'Claude Code',
        prefix: 'eh_abcdef1',
      });
    });
    await assertSucceeds(getDoc(doc(aliceDb, 'users/alice/apiTokenList/tok1')));
    await assertFails(getDoc(doc(bobDb, 'users/alice/apiTokenList/tok1')));
    await assertFails(
      setDoc(doc(aliceDb, 'users/alice/apiTokenList/tok2'), { name: 'Fake', prefix: 'eh_x' }),
    );
    await assertFails(getDoc(doc(aliceDb, 'apiTokens/deadbeef')));
    await assertFails(setDoc(doc(aliceDb, 'apiTokens/deadbeef'), { uid: 'alice' }));
  });

  it('allows today for all plans and gates steps behind General plan with max 20', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore();
    const taskRef = doc(aliceDb, 'users/alice/tasks/today1');
    const step = { id: 's1', text: 'First step', done: false };

    // Free user can set and clear today, invalid format rejected.
    await assertSucceeds(setDoc(taskRef, validTask({ today: '2026-12-19' })));
    await assertSucceeds(updateDoc(taskRef, { today: null, updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(taskRef, { today: 'not-a-date', updatedAt: serverTimestamp() }));

    // Free user cannot create or set non-empty steps.
    await assertFails(
      setDoc(doc(aliceDb, 'users/alice/tasks/sfree'), validTask({ steps: [step] })),
    );
    await assertFails(updateDoc(taskRef, { steps: [step], updatedAt: serverTimestamp() }));

    // General user can save up to 20 valid steps; >20 or empty text denied.
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'entitlements/alice'), { plan: 'general' });
    });
    await assertSucceeds(updateDoc(taskRef, { steps: [step], updatedAt: serverTimestamp() }));
    await assertFails(
      updateDoc(taskRef, {
        steps: Array.from({ length: 21 }, (_, i) => ({ id: `s${i}`, text: 'x', done: false })),
        updatedAt: serverTimestamp(),
      }),
    );
    await assertFails(
      updateDoc(taskRef, {
        steps: [{ id: 's1', text: '', done: false }],
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it('allows owner-only pushTokens and validates remindAt/remindedAt on tasks', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore();
    const bobDb = testEnv.authenticatedContext('bob').firestore();
    const tokenRef = doc(aliceDb, 'users/alice/pushTokens/tok1');

    await assertSucceeds(setDoc(tokenRef, { createdAt: serverTimestamp() }));
    await assertSucceeds(getDoc(tokenRef));
    await assertFails(getDoc(doc(bobDb, 'users/alice/pushTokens/tok1')));
    await assertFails(setDoc(tokenRef, { createdAt: serverTimestamp(), extra: 1 }));
    await assertSucceeds(deleteDoc(tokenRef));

    const taskRef = doc(aliceDb, 'users/alice/tasks/rem1');
    await assertSucceeds(
      setDoc(
        taskRef,
        validTask({
          remindAt: Timestamp.fromDate(new Date('2026-12-20T18:00:00Z')),
          remindedAt: null,
        }),
      ),
    );
    await assertFails(updateDoc(taskRef, { remindAt: 'bad-type', updatedAt: serverTimestamp() }));
  });

  it('allows owner-only private/calendar feedUrls (max 3) and keeps calendarFeeds closed', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore();
    const bobDb = testEnv.authenticatedContext('bob').firestore();
    const calRef = doc(aliceDb, 'users/alice/private/calendar');

    await assertSucceeds(setDoc(calRef, { feedUrls: ['https://calendar.google.com/a.ics'] }));
    await assertSucceeds(getDoc(calRef));
    await assertFails(getDoc(doc(bobDb, 'users/alice/private/calendar')));
    await assertFails(setDoc(doc(bobDb, 'users/alice/private/calendar'), { feedUrls: [] }));
    await assertFails(setDoc(calRef, { feedUrls: ['a', 'b', 'c', 'd'] }));
    await assertFails(setDoc(calRef, { feedUrls: [], extra: 1 }));
    await assertSucceeds(deleteDoc(calRef));

    await assertFails(getDoc(doc(aliceDb, 'calendarFeeds/deadbeef')));
    await assertFails(setDoc(doc(aliceDb, 'calendarFeeds/deadbeef'), { uid: 'alice' }));
  });
});
