import type { QuadrantId, Task } from '@app/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { onSnapshot } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { useAuth } from '@/features/auth/auth-context';
import { getFirebaseServices, readFirebaseConfig } from '@/lib/firebase';
import { completedTasksQuery, completedTasksQueryKey, parseTaskDoc } from './tasks-query';

export function useCompletedTasks(quadrant: QuadrantId, enabled: boolean) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const uid = user?.uid ?? null;
  const active = Boolean(enabled && uid && readFirebaseConfig().apiKey);
  const [errorState, setErrorState] = useState<{ key: string; error: Error | null }>({
    key: '',
    error: null,
  });
  const subKey = `${uid ?? ''}:${quadrant}`;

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
        setErrorState({ key: subKey, error: null });
      },
      (err) => {
        setErrorState({ key: subKey, error: err });
      },
    );
  }, [active, uid, quadrant, queryClient, subKey]);

  const query = useQuery<Task[]>({
    queryKey: uid
      ? completedTasksQueryKey(uid, quadrant)
      : ['tasks', '__signed_out__', 'completed', quadrant],
    queryFn: () => [],
    enabled: active,
  });

  return {
    tasks: active ? (query.data ?? []) : [],
    error: errorState.key === subKey ? errorState.error : null,
  };
}
