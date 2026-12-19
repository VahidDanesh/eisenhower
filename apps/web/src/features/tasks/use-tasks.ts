import type { Task } from '@app/shared';
import { useFirestoreCollection } from '@/lib/firestore-query';
import { useAuth } from '@/features/auth/auth-context';
import { openTasksQuery, parseTaskDoc, sortTasksByRank, tasksQueryKey } from './tasks-query';

export function useTasks() {
  const { user } = useAuth();
  const uid = user?.uid ?? '__signed_out__';
  const res = useFirestoreCollection<Task>(tasksQueryKey(uid), openTasksQuery, parseTaskDoc, {
    sort: sortTasksByRank,
    includeMetadata: true,
  });
  return {
    tasks: res.items,
    isLoading: res.isLoading,
    error: res.error,
    isFromCache: res.isFromCache,
    hasPendingWrites: res.hasPendingWrites,
  };
}
