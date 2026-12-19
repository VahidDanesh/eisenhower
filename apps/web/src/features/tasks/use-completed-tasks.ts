import type { QuadrantId, Task } from '@app/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getCountFromServer, orderBy, query, where } from 'firebase/firestore';
import { useAuth } from '@/features/auth/auth-context';
import { getFirebaseServices, readFirebaseConfig } from '@/lib/firebase';
import { useFirestoreCollection } from '@/lib/firestore-query';
import {
  completedTasksQuery,
  completedTasksQueryKey,
  parseTaskDoc,
  tasksCollection,
} from './tasks-query';

export const completedCountQueryKey = (uid: string, q: QuadrantId) =>
  ['tasks', uid, 'completedCount', q] as const;

export function useCompletedTasks(quadrant: QuadrantId, enabled: boolean) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const uid = user?.uid ?? null;
  const canQuery = Boolean(uid && readFirebaseConfig().apiKey);

  const countQuery = useQuery<number | null>({
    queryKey: completedCountQueryKey(uid ?? '__signed_out__', quadrant),
    queryFn: async () => {
      if (!uid) return null;
      const { db } = getFirebaseServices();
      const q = query(
        tasksCollection(db, uid),
        where('quadrant', '==', quadrant),
        where('completedAt', '!=', null),
        orderBy('completedAt', 'desc'),
      );
      return getCountFromServer(q).then(
        (s) => s.data().count,
        () => null,
      );
    },
    enabled: canQuery,
    staleTime: Infinity,
  });

  const res = useFirestoreCollection<Task>(
    completedTasksQueryKey(uid ?? '__signed_out__', quadrant),
    (db, id) => completedTasksQuery(db, id, quadrant),
    parseTaskDoc,
    {
      enabled,
      onData: (parsed, id) =>
        queryClient.setQueryData<number | null>(completedCountQueryKey(id, quadrant), (prev) =>
          typeof prev === 'number' && prev > parsed.length ? prev : parsed.length,
        ),
    },
  );

  return { tasks: res.items, count: countQuery.data ?? null, error: res.error };
}
