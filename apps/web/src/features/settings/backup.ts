import { parseBackupJson, type BackupPayload, type BackupStatsEntry } from '@app/shared';
import {
  deleteUser,
  EmailAuthProvider,
  GoogleAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDocs,
  serverTimestamp,
  Timestamp,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import { getFirebaseServices } from '@/lib/firebase';
import { toDateOrNull } from '@/lib/firestore-query';

const BATCH_LIMIT = 400;
const toIso = (v: unknown) => toDateOrNull(v)?.toISOString() ?? null;
const toTs = (iso: string | null) => (iso ? Timestamp.fromDate(new Date(iso)) : null);

async function commitInBatches(ops: Array<(batch: ReturnType<typeof writeBatch>) => void>) {
  const { db } = getFirebaseServices();
  for (let i = 0; i < ops.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    for (const op of ops.slice(i, i + BATCH_LIMIT)) op(batch);
    await batch.commit();
  }
}

export async function exportUserData(uid: string): Promise<void> {
  const { db } = getFirebaseServices();
  const [tasksSnap, sessionsSnap, statsSnap] = await Promise.all(
    (['tasks', 'focusSessions', 'stats'] as const).map((name) =>
      getDocs(collection(db, 'users', uid, name)),
    ),
  );
  const stats = Object.fromEntries(statsSnap.docs.map((s) => [s.id, s.data() as BackupStatsEntry]));
  const payload: BackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    tasks: tasksSnap.docs.map((s) => {
      const d: DocumentData = s.data();
      const del = d.delegatedTo as { email?: unknown; at?: unknown } | null;
      return {
        id: s.id,
        title: String(d.title ?? ''),
        quadrant: d.quadrant ?? null,
        rank: String(d.rank ?? 'a0'),
        boardRank: String(d.boardRank ?? d.rank ?? 'a0'),
        statusId: d.statusId ?? null,
        labelIds: Array.isArray(d.labelIds) ? d.labelIds : [],
        goalId: d.goalId ?? null,
        description: typeof d.description === 'string' ? d.description : '',
        dueDate: d.dueDate ?? null,
        today: d.today ?? null,
        steps: Array.isArray(d.steps) ? d.steps : [],
        remindAt: toIso(d.remindAt),
        remindedAt: toIso(d.remindedAt),
        delegatedTo:
          del && typeof del.email === 'string' && toIso(del.at)
            ? { email: del.email, at: toIso(del.at)! }
            : null,
        completedAt: toIso(d.completedAt),
        createdAt: toIso(d.createdAt),
        updatedAt: toIso(d.updatedAt),
        source: d.source === 'api' ? 'api' : 'app',
      };
    }),
    focusSessions: sessionsSnap.docs.map((s) => {
      const d = s.data();
      return {
        id: s.id,
        taskId: String(d.taskId ?? ''),
        startedAt: toIso(d.startedAt) ?? new Date().toISOString(),
        plannedSec: Number(d.plannedSec ?? 1),
        actualSec: Number(d.actualSec ?? 0),
        finished: Boolean(d.finished),
      };
    }),
    stats,
  };
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
  );
  Object.assign(document.createElement('a'), {
    href: url,
    download: `eisenhower-backup-${payload.exportedAt.slice(0, 10)}.json`,
  }).click();
  URL.revokeObjectURL(url);
}

export async function importUserData(uid: string, rawJson: string): Promise<number> {
  const payload = parseBackupJson(rawJson);
  const { db } = getFirebaseServices();
  const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [
    ...payload.tasks.map(
      (task) => (batch: ReturnType<typeof writeBatch>) =>
        batch.set(doc(db, 'users', uid, 'tasks', task.id), {
          title: task.title,
          quadrant: task.quadrant,
          rank: task.rank,
          boardRank: task.boardRank,
          statusId: task.statusId,
          labelIds: task.labelIds,
          goalId: task.goalId,
          description: task.description,
          dueDate: task.dueDate,
          today: task.today,
          steps: task.steps,
          remindAt: toTs(task.remindAt),
          remindedAt: toTs(task.remindedAt),
          delegatedTo: task.delegatedTo
            ? { email: task.delegatedTo.email, at: toTs(task.delegatedTo.at) }
            : null,
          completedAt: toTs(task.completedAt),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          source: 'app',
        }),
    ),
    ...payload.focusSessions.map(
      (s) => (batch: ReturnType<typeof writeBatch>) =>
        batch.set(doc(db, 'users', uid, 'focusSessions', s.id), {
          taskId: s.taskId,
          startedAt: toTs(s.startedAt),
          plannedSec: s.plannedSec,
          actualSec: s.actualSec,
          finished: s.finished,
        }),
    ),
    ...Object.entries(payload.stats).map(
      ([dateKey, entry]) =>
        (batch: ReturnType<typeof writeBatch>) =>
          batch.set(doc(db, 'users', uid, 'stats', dateKey), entry, { merge: true }),
    ),
  ];
  await commitInBatches(ops);
  return payload.tasks.length;
}

export async function reauthenticateCurrentUser(user: User, password?: string): Promise<void> {
  if (user.isAnonymous) return;
  const ids = new Set(user.providerData.map((p) => p.providerId));
  if (ids.has('google.com')) {
    await reauthenticateWithPopup(user, new GoogleAuthProvider());
    return;
  }
  if (ids.has('password') && user.email) {
    if (!password) {
      throw Object.assign(new Error('Password required'), { code: 'auth/missing-password' });
    }
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
  }
}

export async function deleteUserAccountData(user: User, password?: string): Promise<void> {
  await reauthenticateCurrentUser(user, password);
  const { db } = getFirebaseServices();
  const refs = [];
  const tasksSnap = await getDocs(collection(db, 'users', user.uid, 'tasks'));
  for (const taskDoc of tasksSnap.docs) {
    const notesSnap = await getDocs(
      collection(db, 'users', user.uid, 'tasks', taskDoc.id, 'notes'),
    );
    refs.push(...notesSnap.docs.map((n) => n.ref), taskDoc.ref);
  }
  for (const name of [
    'labels',
    'statuses',
    'goals',
    'focusSessions',
    'stats',
    'pushTokens',
  ] as const) {
    refs.push(...(await getDocs(collection(db, 'users', user.uid, name))).docs.map((d) => d.ref));
  }
  refs.push(doc(db, 'users', user.uid, 'private', 'calendar'), doc(db, 'users', user.uid));
  await commitInBatches(refs.map((ref) => (b) => b.delete(ref)));
  await deleteUser(user);
}
