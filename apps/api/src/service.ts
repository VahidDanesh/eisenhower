import {
  createTaskInputSchema,
  quarterKeySchema,
  updateTaskInputSchema,
  type CreateTaskInput,
  type QuadrantId,
  type UpdateTaskInput,
} from '@app/shared';
import {
  FieldValue,
  Timestamp,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase-admin/firestore';
import { generateKeyBetween } from 'fractional-indexing';
import { getAdminServices } from './firebase';
import { hashApiToken } from './tokens';

function serializeDoc(id: string, data: DocumentData) {
  const out: Record<string, unknown> = { id };
  for (const [k, v] of Object.entries(data)) {
    if (v instanceof Timestamp) {
      out[k] = v.toDate().toISOString();
    } else if (v && typeof v === 'object' && 'at' in v && v.at instanceof Timestamp) {
      out[k] = { ...v, at: v.at.toDate().toISOString() };
    } else {
      out[k] = v;
    }
  }
  return out;
}

export async function listTasks(uid: string, quadrant?: QuadrantId | 'inbox') {
  const { db } = getAdminServices();
  let q = db.collection(`users/${uid}/tasks`).where('completedAt', '==', null);
  if (quadrant === 'inbox') q = q.where('quadrant', '==', null);
  else if (quadrant) q = q.where('quadrant', '==', quadrant);
  const snap = await q.get();
  return snap.docs.map((d) => serializeDoc(d.id, d.data()));
}

export async function listCompletedTasks(uid: string, since?: string) {
  const { db } = getAdminServices();
  const tasks = db.collection(`users/${uid}/tasks`);
  const snap = await (
    since
      ? tasks.where('completedAt', '>=', new Date(since))
      : tasks.where('completedAt', '!=', null)
  )
    .orderBy('completedAt', 'desc')
    .limit(100)
    .get();
  return snap.docs.map((d) => serializeDoc(d.id, d.data()));
}

/** Rank that sorts before every given doc. Equal ranks break drag and drop. */
function topRank(docs: QueryDocumentSnapshot[]) {
  const ranks = docs.map((d) => String(d.data().rank ?? 'a0')).sort();
  return generateKeyBetween(null, ranks[0] ?? null);
}

export async function createTask(uid: string, input: CreateTaskInput, idempotencyKey?: string) {
  const parsed = createTaskInputSchema.parse({ ...input, source: 'api' });
  const { db } = getAdminServices();
  const tasksCol = db.collection(`users/${uid}/tasks`);
  const receiptRef = idempotencyKey
    ? db.doc(`users/${uid}/captureBatchReceipts/${hashApiToken(idempotencyKey)}`)
    : null;

  // A transaction, so tasks created at the same time still get different ranks.
  return db.runTransaction(async (tx) => {
    if (receiptRef) {
      const receipt = await tx.get(receiptRef);
      const existingId = String(receipt.data()?.taskId ?? '');
      const existing = existingId ? await tx.get(tasksCol.doc(existingId)) : null;
      if (existing?.exists) return serializeDoc(existing.id, existing.data()!);
    }
    const siblings = await tx.get(
      tasksCol.where('quadrant', '==', parsed.quadrant).where('completedAt', '==', null),
    );
    const rank = topRank(siblings.docs);
    const task = { ...parsed, rank, boardRank: rank, completedAt: null };
    const ref = tasksCol.doc();
    tx.set(ref, {
      ...task,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    if (receiptRef) {
      tx.set(receiptRef, { taskId: ref.id, createdAt: FieldValue.serverTimestamp() });
    }
    return { id: ref.id, ...task };
  });
}

export async function updateTask(uid: string, taskId: string, patch: UpdateTaskInput) {
  const parsed = updateTaskInputSchema.parse(patch);
  const { db } = getAdminServices();
  const ref = db.doc(`users/${uid}/tasks/${taskId}`);
  const snap = await ref.get();
  if (!snap.exists) return null;
  const payload: Record<string, unknown> = {
    ...parsed,
    updatedAt: FieldValue.serverTimestamp(),
  };
  if ('delegatedTo' in parsed) {
    payload.delegatedTo = parsed.delegatedTo
      ? { email: parsed.delegatedTo.email, at: Timestamp.fromDate(parsed.delegatedTo.at) }
      : null;
  }
  // A new reminder time must be sent even if an earlier one already was.
  if ('remindAt' in parsed) payload.remindedAt = null;
  if ('completedAt' in parsed) {
    payload.completedAt = parsed.completedAt ? Timestamp.fromDate(parsed.completedAt) : null;
  }
  await ref.update(payload);
  const updated = await ref.get();
  return serializeDoc(updated.id, updated.data()!);
}

export async function moveTask(uid: string, taskId: string, quadrant: QuadrantId | null) {
  const { db } = getAdminServices();
  const existing = await db
    .collection(`users/${uid}/tasks`)
    .where('quadrant', '==', quadrant)
    .where('completedAt', '==', null)
    .get();
  return updateTask(uid, taskId, { quadrant, rank: topRank(existing.docs) });
}

export async function completeTask(uid: string, taskId: string, completed = true) {
  return updateTask(uid, taskId, { completedAt: completed ? new Date() : null });
}

export async function deleteTask(uid: string, taskId: string): Promise<boolean> {
  const { db } = getAdminServices();
  const ref = db.doc(`users/${uid}/tasks/${taskId}`);
  const snap = await ref.get();
  if (!snap.exists) return false;
  await ref.delete();
  return true;
}

export async function listGoals(uid: string, quarter?: string) {
  const { db } = getAdminServices();
  const q = quarter
    ? db.collection(`users/${uid}/goals`).where('quarter', '==', quarterKeySchema.parse(quarter))
    : db.collection(`users/${uid}/goals`);
  const snap = await q.get();
  return snap.docs.map((d) => serializeDoc(d.id, d.data()));
}

export async function createGoal(uid: string, title: string, quarter: string) {
  const validQuarter = quarterKeySchema.parse(quarter);
  const { db } = getAdminServices();
  const ref = db.collection(`users/${uid}/goals`).doc();
  const existing = await db
    .collection(`users/${uid}/goals`)
    .where('quarter', '==', validQuarter)
    .get();
  const rank = topRank(existing.docs);
  const data = {
    title: title.trim(),
    description: '',
    quarter: validQuarter,
    rank,
    statusId: null,
    labelIds: [],
    dueDate: null,
    completedAt: null,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  };
  await ref.set(data);
  return { id: ref.id, title: data.title, quarter: validQuarter, rank };
}

export async function listLabels(uid: string) {
  const { db } = getAdminServices();
  const snap = await db.collection(`users/${uid}/labels`).get();
  return snap.docs.map((d) => serializeDoc(d.id, d.data()));
}
