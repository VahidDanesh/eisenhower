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
  const [countState, setCountState] = useState<{ key: string; count: number | null }>({
    key: '',
    count: null,
  });
  const subKey = `${uid ?? ''}:${quadrant}`;

  useEffect(() => {
    if (!canQuery || !uid || active) {
      return;
    }
    let cancelled = false;
    const { db } = getFirebaseServices();
    const countQuery = query(
      tasksCollection(db, uid),
      where('quadrant', '==', quadrant),
      where('completedAt', '!=', null),
      orderBy('completedAt', 'desc'),
    );
    void getCountFromServer(countQuery)
      .then((snap) => {
        if (!cancelled) {
          setCountState({ key: subKey, count: snap.data().count });
        }
      })
      .catch(() => {
        // Ignore offline/index count errors; pill stays usable without count.
      });
    return () => {
      cancelled = true;
    };
  }, [canQuery, uid, quadrant, active, subKey]);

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
          const task = parseTaskDoc(docSnap.id, docSnap.data());
          if (task) parsed.push(task);
        }
        queryClient.setQueryData(completedTasksQueryKey(uid, quadrant), parsed);
        setCountState({ key: subKey, count: parsed.length });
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
    count: countState.key === subKey ? countState.count : null,
    error: errorState.key === subKey ? errorState.error : null,
  };
}
