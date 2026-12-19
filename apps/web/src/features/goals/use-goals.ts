import { compareRanks, goalSchema, type Goal } from '@app/shared';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { generateKeyBetween } from 'fractional-indexing';
import { useEffect, useState } from 'react';
import { useAuth } from '@/features/auth/auth-context';
import { currentQuarterKey } from '@/features/tasks/dates';
import { getFirebaseServices } from '@/lib/firebase';

export function useGoals(quarter = currentQuarterKey()) {
  const { user } = useAuth();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!user) return;
    const { db } = getFirebaseServices();
    const q = query(
      collection(db, 'users', user.uid, 'goals'),
      where('quarter', '==', quarter),
      orderBy('rank', 'asc'),
    );
    return onSnapshot(
      q,
      (snap) => {
        const items: Goal[] = [];
        for (const docSnap of snap.docs) {
          const data = docSnap.data();
          const parsed = goalSchema.safeParse({
            id: docSnap.id,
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
          if (parsed.success) items.push(parsed.data);
        }
        items.sort((a, b) => compareRanks(a.rank, b.rank));
        setGoals(items);
        setError(null);
      },
      (err) => setError(err),
    );
  }, [user, quarter]);

  function addGoal(title: string) {
    if (!user) return;
    const trimmed = title.trim();
    if (!trimmed) return;
    const { db } = getFirebaseServices();
    const ref = doc(collection(db, 'users', user.uid, 'goals'));
    const lastRank = goals.length > 0 ? goals[goals.length - 1].rank : null;
    void setDoc(ref, {
      title: trimmed,
      description: '',
      quarter,
      rank: generateKeyBetween(lastRank, null),
      statusId: null,
      labelIds: [],
      dueDate: null,
      completedAt: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  }

  function renameGoal(goalId: string, title: string) {
    if (!user) return;
    const trimmed = title.trim();
    if (!trimmed) return;
    const { db } = getFirebaseServices();
    void updateDoc(doc(db, 'users', user.uid, 'goals', goalId), {
      title: trimmed,
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  }

  function toggleGoal(goal: Goal) {
    if (!user) return;
    const { db } = getFirebaseServices();
    void updateDoc(doc(db, 'users', user.uid, 'goals', goal.id), {
      completedAt: goal.completedAt ? null : serverTimestamp(),
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  }

  function moveGoal(goalId: string, direction: -1 | 1) {
    if (!user) return;
    const idx = goals.findIndex((g) => g.id === goalId);
    const swapIdx = idx + direction;
    if (idx === -1 || swapIdx < 0 || swapIdx >= goals.length) return;
    const rest = goals.filter((g) => g.id !== goalId);
    const prevRank = swapIdx > 0 ? rest[swapIdx - 1].rank : null;
    const nextRank = swapIdx < rest.length ? rest[swapIdx].rank : null;
    const { db } = getFirebaseServices();
    void updateDoc(doc(db, 'users', user.uid, 'goals', goalId), {
      rank: generateKeyBetween(prevRank, nextRank),
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  }

  function deleteGoal(goalId: string) {
    if (!user) return;
    const { db } = getFirebaseServices();
    void deleteDoc(doc(db, 'users', user.uid, 'goals', goalId)).catch(() => {});
  }

  return {
    quarter,
    goals: user ? goals : [],
    error: user ? error : null,
    addGoal,
    renameGoal,
    toggleGoal,
    moveGoal,
    deleteGoal,
  };
}
