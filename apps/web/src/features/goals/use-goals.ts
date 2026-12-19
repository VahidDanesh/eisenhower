import { compareRanks, goalSchema, type Goal } from '@app/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type DocumentData,
} from 'firebase/firestore';
import { generateKeyBetween } from 'fractional-indexing';
import { useAuth } from '@/features/auth/auth-context';
import { currentQuarterKey } from '@/features/tasks/dates';
import { tasksCollection } from '@/features/tasks/tasks-query';
import { getFirebaseServices, readFirebaseConfig } from '@/lib/firebase';
import { toDateOrNull, useFirestoreCollection } from '@/lib/firestore-query';

export const goalsQueryKey = (uid: string, quarter: string) => ['goals', uid, quarter] as const;
export const goalTotalCountKey = (uid: string, goalId: string) =>
  ['goals', uid, 'totalCount', goalId] as const;

export function parseGoalDoc(id: string, data: DocumentData): Goal | null {
  const parsed = goalSchema.safeParse({
    id,
    title: data.title,
    description: typeof data.description === 'string' ? data.description : '',
    quarter: data.quarter,
    rank: data.rank,
    statusId: data.statusId ?? null,
    labelIds: Array.isArray(data.labelIds) ? data.labelIds : [],
    dueDate: data.dueDate ?? null,
    completedAt: toDateOrNull(data.completedAt),
    createdAt: toDateOrNull(data.createdAt),
    updatedAt: toDateOrNull(data.updatedAt),
  });
  return parsed.success ? parsed.data : null;
}

export const nextGoalRank = (goals: Goal[]) =>
  generateKeyBetween(null, goals.length > 0 ? goals[0].rank : null);

export function useGoalTotalCount(goalId: string) {
  const { user } = useAuth();
  const uid = user?.uid ?? null;
  const q = useQuery<number | null>({
    queryKey: goalTotalCountKey(uid ?? '__signed_out__', goalId),
    queryFn: () =>
      uid
        ? getCountFromServer(
            query(tasksCollection(getFirebaseServices().db, uid), where('goalId', '==', goalId)),
          ).then(
            (s) => s.data().count,
            () => null,
          )
        : null,
    enabled: Boolean(uid && readFirebaseConfig().apiKey),
    staleTime: Infinity,
  });
  return q.data ?? null;
}

export function useGoalProgressState(goalId: string, openCount: number) {
  const totalFromServer = useGoalTotalCount(goalId);
  const total = Math.max(openCount, totalFromServer ?? 0);
  const done = Math.max(0, total - openCount);
  return { total, done, percent: total === 0 ? 0 : Math.round((done / total) * 100) };
}

export function useGoals(quarter = currentQuarterKey()) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const uid = user?.uid ?? null;
  const qKey = goalsQueryKey(uid ?? '__signed_out__', quarter);
  const res = useFirestoreCollection<Goal>(
    qKey,
    (db, id) =>
      query(
        collection(db, 'users', id, 'goals'),
        where('quarter', '==', quarter),
        orderBy('rank', 'asc'),
      ),
    parseGoalDoc,
    { sort: (items) => items.sort((a, b) => compareRanks(a.rank, b.rank)) },
  );

  const list = () => (uid ? (qc.getQueryData<Goal[]>(qKey) ?? res.items) : []);
  const ref = (id?: string) => {
    const col = collection(getFirebaseServices().db, 'users', uid!, 'goals');
    return id ? doc(col, id) : doc(col);
  };

  return {
    quarter,
    goals: res.items,
    error: res.error,
    addGoal: (title: string) => {
      if (!uid || !title.trim()) return;
      void setDoc(ref(), {
        title: title.trim(),
        description: '',
        quarter,
        rank: nextGoalRank(list()),
        statusId: null,
        labelIds: [],
        dueDate: null,
        completedAt: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    },
    renameGoal: (id: string, title: string) =>
      uid && title.trim()
        ? void updateDoc(ref(id), { title: title.trim(), updatedAt: serverTimestamp() }).catch(
            () => {},
          )
        : undefined,
    toggleGoal: (goal: Goal) =>
      uid
        ? void updateDoc(ref(goal.id), {
            completedAt: goal.completedAt ? null : serverTimestamp(),
            updatedAt: serverTimestamp(),
          }).catch(() => {})
        : undefined,
    moveGoal: (id: string, dir: -1 | 1) => {
      if (!uid) return;
      const items = list();
      const idx = items.findIndex((g) => g.id === id);
      const swap = idx + dir;
      if (idx === -1 || swap < 0 || swap >= items.length) return;
      const rest = items.filter((g) => g.id !== id);
      void updateDoc(ref(id), {
        rank: generateKeyBetween(
          swap > 0 ? rest[swap - 1].rank : null,
          swap < rest.length ? rest[swap].rank : null,
        ),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    },
    deleteGoal: (id: string) => (uid ? void deleteDoc(ref(id)).catch(() => {}) : undefined),
  };
}
