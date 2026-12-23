import {
  compareRanks,
  createTaskInputSchema,
  plainDateSchema,
  taskSchema,
  updateTaskInputSchema,
  type CreateTaskInput,
  type QuadrantId,
  type Task,
  type UpdateTaskInput,
} from '@app/shared';
import {
  collection,
  doc,
  limit,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  where,
  type DocumentData,
  type Firestore,
} from 'firebase/firestore';

export const COMPLETED_HISTORY_LIMIT = 10;

export function tasksQueryKey(uid: string) {
  return ['tasks', uid] as const;
}

export function completedTasksQueryKey(uid: string, quadrant: QuadrantId) {
  return ['tasks', uid, 'completed', quadrant] as const;
}

export function tasksCollection(db: Firestore, uid: string) {
  return collection(db, 'users', uid, 'tasks');
}

export function taskDocRef(db: Firestore, uid: string, taskId: string) {
  return doc(db, 'users', uid, 'tasks', taskId);
}

export function openTasksQuery(db: Firestore, uid: string) {
  return query(tasksCollection(db, uid), where('completedAt', '==', null));
}

export function completedTasksQuery(db: Firestore, uid: string, quadrant: QuadrantId) {
  return query(
    tasksCollection(db, uid),
    where('quadrant', '==', quadrant),
    where('completedAt', '!=', null),
    orderBy('completedAt', 'desc'),
    limit(COMPLETED_HISTORY_LIMIT),
  );
}

import { toDateOrNull } from '@/lib/firestore-query';

export function parseTaskDoc(id: string, data: DocumentData): Task | null {
  const delegatedRaw = data.delegatedTo;
  const delegatedAt =
    delegatedRaw && typeof delegatedRaw === 'object' && 'at' in delegatedRaw
      ? toDateOrNull(delegatedRaw.at)
      : null;

  const candidate = {
    id,
    title: data.title,
    quadrant: data.quadrant ?? null,
    rank: data.rank,
    boardRank: data.boardRank ?? data.rank,
    statusId: data.statusId ?? null,
    labelIds: Array.isArray(data.labelIds) ? data.labelIds : [],
    goalId: data.goalId ?? null,
    description: typeof data.description === 'string' ? data.description : '',
    // A date that doesn't exist counts as no date, so the task still shows.
    dueDate: plainDateSchema.safeParse(data.dueDate).data ?? null,
    today: plainDateSchema.safeParse(data.today).data ?? null,
    steps: Array.isArray(data.steps) ? data.steps : [],
    remindAt: toDateOrNull(data.remindAt),
    remindedAt: toDateOrNull(data.remindedAt),
    delegatedTo:
      delegatedRaw &&
      typeof delegatedRaw === 'object' &&
      typeof delegatedRaw.email === 'string' &&
      delegatedAt
        ? { email: delegatedRaw.email, at: delegatedAt }
        : null,
    completedAt: toDateOrNull(data.completedAt),
    createdAt: toDateOrNull(data.createdAt),
    updatedAt: toDateOrNull(data.updatedAt),
    source: data.source ?? 'app',
  };

  const result = taskSchema.safeParse(candidate);
  return result.success ? result.data : null;
}

export function sortTasksByRank(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => compareRanks(a.rank, b.rank));
}

export function buildTaskCreateDoc(input: CreateTaskInput) {
  const parsed = createTaskInputSchema.parse(input);
  return {
    ...parsed,
    remindAt: parsed.remindAt ? Timestamp.fromDate(parsed.remindAt) : null,
    remindedAt: parsed.remindedAt ? Timestamp.fromDate(parsed.remindedAt) : null,
    delegatedTo: parsed.delegatedTo
      ? { email: parsed.delegatedTo.email, at: Timestamp.fromDate(parsed.delegatedTo.at) }
      : null,
    completedAt: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export function buildTaskUpdateDoc(patch: UpdateTaskInput) {
  const parsed = updateTaskInputSchema.parse(patch);
  const payload: Record<string, unknown> = {
    ...parsed,
    updatedAt: serverTimestamp(),
  };

  if ('delegatedTo' in parsed) {
    payload.delegatedTo = parsed.delegatedTo
      ? { email: parsed.delegatedTo.email, at: Timestamp.fromDate(parsed.delegatedTo.at) }
      : null;
  }

  if ('completedAt' in parsed) {
    payload.completedAt = parsed.completedAt ? Timestamp.fromDate(parsed.completedAt) : null;
  }

  if ('remindAt' in parsed) {
    payload.remindAt = parsed.remindAt ? Timestamp.fromDate(parsed.remindAt) : null;
  }

  if ('remindedAt' in parsed) {
    payload.remindedAt = parsed.remindedAt ? Timestamp.fromDate(parsed.remindedAt) : null;
  }

  return payload;
}
