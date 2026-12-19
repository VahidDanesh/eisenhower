import type { QuadrantId, Task } from '@app/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getCountFromServer, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { useAuth } from '@/features/auth/auth-context';
import { getFirebaseServices, readFirebaseConfig } from '@/lib/firebase';
import {
  completedTasksQuery,
  completedTasksQueryKey,
  parseTaskDoc,
  tasksCollection,
} from './tasks-query';

export function completedCountQueryKey(uid: string, quadrant: QuadrantId) {
  return ['tasks', uid, 'completedCount', quadrant] as const;
}

export function useCompletedTasks(quadrant: QuadrantId, enabled: boolean) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const uid = user?.uid ?? null;
  const canQuery = Boolean(uid && readFirebaseConfig().apiKey);
  const active = Boolean(enabled && canQuery);
  const [errorState, setErrorState] = useState<{ key: string; error: Error | null }>({
    key: '',
    error: null,
  });
  const subKey = `${uid ?? ''}:${quadrant}`;

  const countQuery = useQuery<number | null>({
    queryKey: uid
      ? completedCountQueryKey(uid, quadrant)
      : ['tasks', '__signed_out__', 'completedCount', quadrant],
    queryFn: async () => {
      if (!uid) return null;
      const { db } = getFirebaseServices();
      const q = query(
        tasksCollection(db, uid),
        where('quadrant', '==', quadrant),
        where('completedAt', '!=', null),
        orderBy('completedAt', 'desc'),
      );
      try {
        const snap = await getCountFromServer(q);
        return snap.data().count;
      } catch {
        return null;
      }
    },
    enabled: canQuery,
    staleTime: Infinity,
  });

  useEffect(() => {
    if (!active || !uid) {
      return;
    }

    const { db } = getFirebaseServices();
    return onSnapshot(
      completedTasksQuery(db, uid, quadrant),
      (snapshot) => {
        const parsed: Task[] = [];
        for (const docSnap of snapshot.docs) {
          const task = parseTaskDoc(docSnap.id, docSnap.data({ serverTimestamps: 'estimate' }));
          if (task) parsed.push(task);
        }
        queryClient.setQueryData(completedTasksQueryKey(uid, quadrant), parsed);
        queryClient.setQueryData<number | null>(completedCountQueryKey(uid, quadrant), (prev) =>
          typeof prev === 'number' && prev > parsed.length ? prev : parsed.length,
        );
        setErrorState({ key: subKey, error: null });
      },
      (err) => {
        setErrorState({ key: subKey, error: err });
      },
    );
  }, [active, uid, quadrant, queryClient, subKey]);

  const tasksQuery = useQuery<Task[]>({
    queryKey: uid
      ? completedTasksQueryKey(uid, quadrant)
      : ['tasks', '__signed_out__', 'completed', quadrant],
    queryFn: () => [],
    enabled: active,
  });

  return {
    tasks: active ? (tasksQuery.data ?? []) : [],
    count: countQuery.data ?? null,
    error: errorState.key === subKey ? errorState.error : null,
  };
}
