import { readFileSync } from 'node:fs';
import {
  assertFails,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const PROJECT_ID = 'demo-eisenhower-planning';

let testEnv: RulesTestEnvironment;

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

describe('firestore.rules baseline (step 0.3 deny-all)', () => {
  it('denies unauthenticated reads and writes', async () => {
    const db = testEnv.unauthenticatedContext().firestore();
    const ref = doc(db, 'users/alice/tasks/t1');
    await assertFails(getDoc(ref));
    await assertFails(setDoc(ref, { title: 'Test' }));
  });

  it('denies authenticated reads and writes until step 1.2 rules are added', async () => {
    const db = testEnv.authenticatedContext('alice').firestore();
    const ref = doc(db, 'users/alice/tasks/t1');
    await assertFails(getDoc(ref));
    await assertFails(setDoc(ref, { title: 'Test' }));
  });
});
