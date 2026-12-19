import {
  createTaskInputSchema,
  quarterKeySchema,
  updateTaskInputSchema,
  type CreateTaskInput,
  type QuadrantId,
  type UpdateTaskInput,
} from '@app/shared';
import { FieldValue, Timestamp, type DocumentData } from 'firebase-admin/firestore';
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

export async function createTask(uid: string, input: CreateTaskInput, idempotencyKey?: string) {
  const parsed = createTaskInputSchema.parse({ ...input, source: 'api' });
  const { db } = getAdminServices();
  const tasksCol = db.collection(`users/${uid}/tasks`);

  if (idempotencyKey) {
    const receiptRef = db.doc(`users/${uid}/captureBatchReceipts/${hashApiToken(idempotencyKey)}`);
    return db.runTransaction(async (tx) => {
      const receipt = await tx.get(receiptRef);
      if (receipt.exists) {
        const existingId = String(receipt.data()?.taskId ?? '');
        const existing = existingId ? await tx.get(tasksCol.doc(existingId)) : null;
        if (existing?.exists) return serializeDoc(existing.id, existing.data()!);
      }
      const ref = tasksCol.doc();
      const docData = {
        ...parsed,
        delegatedTo: parsed.delegatedTo
          ? { email: parsed.delegatedTo.email, at: Timestamp.fromDate(parsed.delegatedTo.at) }
          : null,
        completedAt: null,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      };
      tx.set(ref, docData);
      tx.set(receiptRef, { taskId: ref.id, createdAt: FieldValue.serverTimestamp() });
      return { id: ref.id, ...parsed, completedAt: null };
    });
  }

  const ref = tasksCol.doc();
  await ref.set({
    ...parsed,
    delegatedTo: parsed.delegatedTo
      ? { email: parsed.delegatedTo.email, at: Timestamp.fromDate(parsed.delegatedTo.at) }
      : null,
    completedAt: null,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  return { id: ref.id, ...parsed, completedAt: null };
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
  const ranks = existing.docs.map((d) => String(d.data().rank ?? 'a0')).sort();
  const rank = generateKeyBetween(null, ranks[0] ?? null);
  return updateTask(uid, taskId, { quadrant, rank });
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
  const ranks = existing.docs.map((d) => String(d.data().rank ?? 'a0')).sort();
  const rank = generateKeyBetween(null, ranks[0] ?? null);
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
