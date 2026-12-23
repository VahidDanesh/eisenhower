import {
  hasFeature,
  labelSchema,
  parseBackupJson,
  plainDateSchema,
  statusSchema,
  type BackupPayload,
  type BackupStatsEntry,
  type PlanId,
} from '@app/shared';
import {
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
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import { parseGoalDoc } from '@/features/goals/use-goals';
import { apiUrl } from '@/lib/api';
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
  const [tasksSnap, sessionsSnap, statsSnap, labelsSnap, statusesSnap, goalsSnap] =
    await Promise.all(
      (['tasks', 'focusSessions', 'stats', 'labels', 'statuses', 'goals'] as const).map((name) =>
        getDocs(collection(db, 'users', uid, name)),
      ),
    );
  const notes = await Promise.all(
    tasksSnap.docs.map(async (task) =>
      (await getDocs(query(collection(task.ref, 'notes'), orderBy('createdAt', 'asc')))).docs.map(
        (note) => ({ id: note.id, taskId: task.id, body: String(note.data().body ?? '') }),
      ),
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
        dueDate: plainDateSchema.safeParse(d.dueDate).data ?? null,
        today: plainDateSchema.safeParse(d.today).data ?? null,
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
    // One damaged record must not make the whole file unreadable, so those are left out.
    labels: labelsSnap.docs.flatMap(
      (s) => labelSchema.safeParse({ ...s.data(), id: s.id }).data ?? [],
    ),
    statuses: statusesSnap.docs.flatMap(
      (s) => statusSchema.safeParse({ ...s.data(), id: s.id }).data ?? [],
    ),
    goals: goalsSnap.docs.flatMap((s) => {
      const goal = parseGoalDoc(s.id, s.data());
      if (!goal) return [];
      return [
        {
          id: goal.id,
          title: goal.title,
          description: goal.description,
          quarter: goal.quarter,
          rank: goal.rank,
          statusId: goal.statusId,
          labelIds: goal.labelIds,
          dueDate: goal.dueDate,
          completedAt: toIso(goal.completedAt),
        },
      ];
    }),
    notes: notes.flat(),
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

/** Adds what is missing from the account. Never changes anything that is already there. */
export async function importUserData(uid: string, rawJson: string, plan: PlanId): Promise<number> {
  const payload = parseBackupJson(rawJson);
  const { db } = getFirebaseServices();
  const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

  async function addMissing<T>(
    path: string,
    items: T[],
    toDoc: (item: T) => { id: string; data: DocumentData },
  ): Promise<number> {
    if (items.length === 0) return 0;
    const col = collection(db, 'users', uid, ...path.split('/'));
    const existing = new Set((await getDocs(col)).docs.map((d) => d.id));
    const missing = items.map(toDoc).filter((item) => !existing.has(item.id));
    ops.push(
      ...missing.map(({ id, data }) => (batch: ReturnType<typeof writeBatch>) => {
        batch.set(doc(col, id), data);
      }),
    );
    return missing.length;
  }

  const now = { createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
  const added = await addMissing('tasks', payload.tasks, ({ id, ...task }) => ({
    id,
    data: {
      ...task,
      remindAt: toTs(task.remindAt),
      remindedAt: toTs(task.remindedAt),
      delegatedTo: task.delegatedTo
        ? { email: task.delegatedTo.email, at: toTs(task.delegatedTo.at) }
        : null,
      completedAt: toTs(task.completedAt),
      ...now,
      source: 'app',
    },
  }));
  await addMissing('focusSessions', payload.focusSessions, ({ id, ...session }) => ({
    id,
    data: { ...session, startedAt: toTs(session.startedAt) },
  }));
  await addMissing('stats', Object.entries(payload.stats), ([id, data]) => ({ id, data }));
  // The rules refuse these on lower plans, which would fail the whole import.
  if (hasFeature(plan, 'statusesAndLabels')) {
    await addMissing('labels', payload.labels, ({ id, ...data }) => ({ id, data }));
    await addMissing('statuses', payload.statuses, ({ id, ...data }) => ({ id, data }));
  }
  if (hasFeature(plan, 'quarterlyGoals')) {
    await addMissing('goals', payload.goals, ({ id, ...goal }) => ({
      id,
      data: { ...goal, completedAt: toTs(goal.completedAt), ...now },
    }));
    for (const taskId of new Set(payload.notes.map((note) => note.taskId))) {
      await addMissing(
        `tasks/${taskId}/notes`,
        payload.notes.filter((note) => note.taskId === taskId),
        ({ id, body }) => ({ id, data: { body, createdAt: serverTimestamp() } }),
      );
    }
  }
  await commitInBatches(ops);
  return added;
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
  // The API also revokes API tokens and calendar links, which the app itself may not touch.
  const res = await fetch(`${apiUrl()}/v1/account`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${await user.getIdToken(true)}` },
  });
  if (!res.ok) throw new Error('Account deletion failed');
}
