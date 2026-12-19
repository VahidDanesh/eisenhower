import {
  parseBackupJson,
  type BackupFocusSession,
  type BackupPayload,
  type BackupStatsEntry,
  type BackupTask,
} from '@app/shared';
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

const BATCH_LIMIT = 400;

function toIso(value: unknown): string | null {
  return value instanceof Timestamp ? value.toDate().toISOString() : null;
}

function serializeTask(id: string, data: DocumentData): BackupTask {
  const delegated = data.delegatedTo;
  const delegatedAt =
    delegated && typeof delegated === 'object' ? toIso((delegated as { at?: unknown }).at) : null;
  return {
    id,
    title: String(data.title ?? ''),
    quadrant: data.quadrant ?? null,
    rank: String(data.rank ?? 'a0'),
    boardRank: String(data.boardRank ?? data.rank ?? 'a0'),
    statusId: data.statusId ?? null,
    labelIds: Array.isArray(data.labelIds) ? data.labelIds : [],
    goalId: data.goalId ?? null,
    description: typeof data.description === 'string' ? data.description : '',
    dueDate: data.dueDate ?? null,
    delegatedTo:
      delegated &&
      typeof delegated === 'object' &&
      typeof (delegated as { email?: unknown }).email === 'string' &&
      delegatedAt
        ? { email: String((delegated as { email: string }).email), at: delegatedAt }
        : null,
    completedAt: toIso(data.completedAt),
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
    source: data.source === 'api' ? 'api' : 'app',
  };
}

export async function exportUserData(uid: string): Promise<void> {
  const { db } = getFirebaseServices();
  const [tasksSnap, sessionsSnap, statsSnap] = await Promise.all([
    getDocs(collection(db, 'users', uid, 'tasks')),
    getDocs(collection(db, 'users', uid, 'focusSessions')),
    getDocs(collection(db, 'users', uid, 'stats')),
  ]);

  const tasks = tasksSnap.docs.map((snap) => serializeTask(snap.id, snap.data()));
  const focusSessions: BackupFocusSession[] = sessionsSnap.docs.map((snap) => {
    const d = snap.data();
    return {
      id: snap.id,
      taskId: String(d.taskId ?? ''),
      startedAt: toIso(d.startedAt) ?? new Date().toISOString(),
      plannedSec: Number(d.plannedSec ?? 1),
      actualSec: Number(d.actualSec ?? 0),
      finished: Boolean(d.finished),
    };
  });
  const stats: Record<string, BackupStatsEntry> = {};
  for (const snap of statsSnap.docs) {
    stats[snap.id] = snap.data() as BackupStatsEntry;
  }

  const payload: BackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    tasks,
    focusSessions,
    stats,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `waymark-backup-${payload.exportedAt.slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

export async function importUserData(uid: string, rawJson: string): Promise<number> {
  const payload = parseBackupJson(rawJson);
  const { db } = getFirebaseServices();
  const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

  for (const task of payload.tasks) {
    const ref = doc(db, 'users', uid, 'tasks', task.id);
    ops.push((batch) =>
      batch.set(ref, {
        title: task.title,
        quadrant: task.quadrant,
        rank: task.rank,
        boardRank: task.boardRank,
        statusId: task.statusId,
        labelIds: task.labelIds,
        goalId: task.goalId,
        description: task.description,
        dueDate: task.dueDate,
        delegatedTo: task.delegatedTo
          ? { email: task.delegatedTo.email, at: Timestamp.fromDate(new Date(task.delegatedTo.at)) }
          : null,
        completedAt: task.completedAt ? Timestamp.fromDate(new Date(task.completedAt)) : null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        source: 'app',
      }),
    );
  }

  for (const session of payload.focusSessions) {
    const ref = doc(db, 'users', uid, 'focusSessions', session.id);
    ops.push((batch) =>
      batch.set(ref, {
        taskId: session.taskId,
        startedAt: Timestamp.fromDate(new Date(session.startedAt)),
        plannedSec: session.plannedSec,
        actualSec: session.actualSec,
        finished: session.finished,
      }),
    );
  }

  for (const [dateKey, entry] of Object.entries(payload.stats)) {
    const ref = doc(db, 'users', uid, 'stats', dateKey);
    ops.push((batch) => batch.set(ref, entry, { merge: true }));
  }

  for (let i = 0; i < ops.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    for (const apply of ops.slice(i, i + BATCH_LIMIT)) apply(batch);
    await batch.commit();
  }

  return payload.tasks.length;
}

export async function reauthenticateCurrentUser(user: User, password?: string): Promise<void> {
  if (user.isAnonymous) return;
  const providerIds = new Set(user.providerData.map((item) => item.providerId));
  if (providerIds.has('google.com')) {
    await reauthenticateWithPopup(user, new GoogleAuthProvider());
    return;
  }
  if (providerIds.has('password') && user.email) {
    if (!password) {
      const err = new Error('Password required') as Error & { code?: string };
      err.code = 'auth/missing-password';
      throw err;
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
    for (const noteDoc of notesSnap.docs) refs.push(noteDoc.ref);
    refs.push(taskDoc.ref);
  }

  for (const name of ['labels', 'statuses', 'goals', 'focusSessions', 'stats'] as const) {
    const snap = await getDocs(collection(db, 'users', user.uid, name));
    for (const docSnap of snap.docs) {
      refs.push(docSnap.ref);
    }
  }

  refs.push(doc(db, 'users', user.uid));

  for (let i = 0; i < refs.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    for (const ref of refs.slice(i, i + BATCH_LIMIT)) batch.delete(ref);
    await batch.commit();
  }

  await deleteUser(user);
}
