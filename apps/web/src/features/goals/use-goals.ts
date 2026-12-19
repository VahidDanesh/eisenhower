import { compareRanks, goalSchema, type Goal } from '@app/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type DocumentData,
} from 'firebase/firestore';
import { generateKeyBetween } from 'fractional-indexing';
import { useEffect, useState } from 'react';
import { useAuth } from '@/features/auth/auth-context';
import { currentQuarterKey } from '@/features/tasks/dates';
import { tasksCollection } from '@/features/tasks/tasks-query';
import { getFirebaseServices, readFirebaseConfig } from '@/lib/firebase';

export function goalsQueryKey(uid: string, quarter: string) {
  return ['goals', uid, quarter] as const;
}

export function goalTotalCountKey(uid: string, goalId: string) {
  return ['goals', uid, 'totalCount', goalId] as const;
}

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
    completedAt: data.completedAt instanceof Timestamp ? data.completedAt.toDate() : null,
    createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toDate() : null,
    updatedAt: data.updatedAt instanceof Timestamp ? data.updatedAt.toDate() : null,
  });
  return parsed.success ? parsed.data : null;
}

export function nextGoalRank(goals: Goal[]): string {
  const firstRank = goals.length > 0 ? goals[0].rank : null;
  return generateKeyBetween(null, firstRank);
}

export function useGoalTotalCount(goalId: string) {
  const { user } = useAuth();
  const uid = user?.uid ?? null;
  const enabled = Boolean(uid && readFirebaseConfig().apiKey);

  const countQuery = useQuery<number | null>({
    queryKey: uid
      ? goalTotalCountKey(uid, goalId)
      : ['goals', '__signed_out__', 'totalCount', goalId],
    queryFn: async () => {
      if (!uid) return null;
      const { db } = getFirebaseServices();
      try {
        const snap = await getCountFromServer(
          query(tasksCollection(db, uid), where('goalId', '==', goalId)),
        );
        return snap.data().count;
      } catch {
        return null;
      }
    },
    enabled,
    staleTime: Infinity,
  });

  return countQuery.data ?? null;
}

export function useGoals(quarter = currentQuarterKey()) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const uid = user?.uid ?? null;
  const enabled = Boolean(uid && readFirebaseConfig().apiKey);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!uid || !readFirebaseConfig().apiKey) return;
    const { db } = getFirebaseServices();
    const q = query(
      collection(db, 'users', uid, 'goals'),
      where('quarter', '==', quarter),
      orderBy('rank', 'asc'),
    );
    return onSnapshot(
      q,
      (snap) => {
        const items: Goal[] = [];
        for (const docSnap of snap.docs) {
          const parsed = parseGoalDoc(docSnap.id, docSnap.data({ serverTimestamps: 'estimate' }));
          if (parsed) items.push(parsed);
        }
        items.sort((a, b) => compareRanks(a.rank, b.rank));
        queryClient.setQueryData(goalsQueryKey(uid, quarter), items);
        setError(null);
      },
      (err) => setError(err),
    );
  }, [uid, quarter, queryClient]);

  const goalsQuery = useQuery<Goal[]>({
    queryKey: uid ? goalsQueryKey(uid, quarter) : ['goals', '__signed_out__', quarter],
    queryFn: () => [],
    enabled,
  });

  const goals = uid ? (goalsQuery.data ?? []) : [];

  function currentList(): Goal[] {
    if (!uid) return [];
    return queryClient.getQueryData<Goal[]>(goalsQueryKey(uid, quarter)) ?? goals;
  }

  function addGoal(title: string) {
    if (!uid) return;
    const trimmed = title.trim();
    if (!trimmed) return;
    const { db } = getFirebaseServices();
    const ref = doc(collection(db, 'users', uid, 'goals'));
    const rank = nextGoalRank(currentList());
    void setDoc(ref, {
      title: trimmed,
      description: '',
      quarter,
      rank,
      statusId: null,
      labelIds: [],
      dueDate: null,
      completedAt: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  }

  function renameGoal(goalId: string, title: string) {
    if (!uid) return;
    const trimmed = title.trim();
    if (!trimmed) return;
    const { db } = getFirebaseServices();
    void updateDoc(doc(db, 'users', uid, 'goals', goalId), {
      title: trimmed,
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  }

  function toggleGoal(goal: Goal) {
    if (!uid) return;
    const { db } = getFirebaseServices();
    void updateDoc(doc(db, 'users', uid, 'goals', goal.id), {
      completedAt: goal.completedAt ? null : serverTimestamp(),
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  }

  function moveGoal(goalId: string, direction: -1 | 1) {
    if (!uid) return;
    const list = currentList();
    const idx = list.findIndex((g) => g.id === goalId);
    const swapIdx = idx + direction;
    if (idx === -1 || swapIdx < 0 || swapIdx >= list.length) return;
    const rest = list.filter((g) => g.id !== goalId);
    const prevRank = swapIdx > 0 ? rest[swapIdx - 1].rank : null;
    const nextRank = swapIdx < rest.length ? rest[swapIdx].rank : null;
    const { db } = getFirebaseServices();
    void updateDoc(doc(db, 'users', uid, 'goals', goalId), {
      rank: generateKeyBetween(prevRank, nextRank),
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  }

  function deleteGoal(goalId: string) {
    if (!uid) return;
    const { db } = getFirebaseServices();
    void deleteDoc(doc(db, 'users', uid, 'goals', goalId)).catch(() => {});
  }

  return {
    quarter,
    goals,
    error: uid ? error : null,
    addGoal,
    renameGoal,
    toggleGoal,
    moveGoal,
    deleteGoal,
  };
}
