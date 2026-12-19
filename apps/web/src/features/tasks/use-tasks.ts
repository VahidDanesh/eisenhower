import type { Task } from '@app/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { onSnapshot } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { useAuth } from '@/features/auth/auth-context';
import { getFirebaseServices, readFirebaseConfig } from '@/lib/firebase';
import { openTasksQuery, parseTaskDoc, sortTasksByRank, tasksQueryKey } from './tasks-query';

export interface UseTasksResult {
  tasks: Task[];
  isLoading: boolean;
  error: Error | null;
  isFromCache: boolean;
  hasPendingWrites: boolean;
}

interface SnapshotState {
  uid: string | null;
  hasSnapshot: boolean;
  isFromCache: boolean;
  hasPendingWrites: boolean;
  error: Error | null;
}

const INITIAL_STATE: SnapshotState = {
  uid: null,
  hasSnapshot: false,
  isFromCache: false,
  hasPendingWrites: false,
  error: null,
};

export function useTasks(): UseTasksResult {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const uid = user?.uid ?? null;
  const enabled = Boolean(uid && readFirebaseConfig().apiKey);
  const [snapState, setSnapState] = useState<SnapshotState>(INITIAL_STATE);

  useEffect(() => {
    if (!uid || !readFirebaseConfig().apiKey) {
      return;
    }

    const { db } = getFirebaseServices();
    return onSnapshot(
      openTasksQuery(db, uid),
      { includeMetadataChanges: true },
      (snapshot) => {
        const parsed: Task[] = [];
        for (const docSnap of snapshot.docs) {
          const task = parseTaskDoc(docSnap.id, docSnap.data({ serverTimestamps: 'estimate' }));
          if (task) parsed.push(task);
        }
        queryClient.setQueryData(tasksQueryKey(uid), sortTasksByRank(parsed));
        setSnapState({
          uid,
          hasSnapshot: true,
          isFromCache: snapshot.metadata.fromCache,
          hasPendingWrites: snapshot.metadata.hasPendingWrites,
          error: null,
        });
      },
      (err) => {
        setSnapState({
          uid,
          hasSnapshot: true,
          isFromCache: false,
          hasPendingWrites: false,
          error: err,
        });
      },
    );
  }, [uid, queryClient]);

  const query = useQuery<Task[]>({
    queryKey: uid ? tasksQueryKey(uid) : ['tasks', '__signed_out__'],
    queryFn: () => [],
    enabled,
  });

  const active = snapState.uid === uid ? snapState : INITIAL_STATE;

  return {
    tasks: uid ? (query.data ?? []) : [],
    isLoading: enabled ? !active.hasSnapshot && !active.error : false,
    error: active.error ?? query.error ?? null,
    isFromCache: active.isFromCache,
    hasPendingWrites: active.hasPendingWrites,
  };
}
