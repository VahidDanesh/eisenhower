import {
  DEFAULT_STATUSES,
  compareRanks,
  labelSchema,
  statusSchema,
  type StatusKind,
  type TaskLabel,
  type TaskStatus,
} from '@app/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { generateKeyBetween } from 'fractional-indexing';
import { useEffect } from 'react';
import { useAuth } from '@/features/auth/auth-context';
import { getFirebaseServices, readFirebaseConfig } from '@/lib/firebase';

export function labelsQueryKey(uid: string) {
  return ['labels', uid] as const;
}

export function statusesQueryKey(uid: string) {
  return ['statuses', uid] as const;
}

export function useLabels() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const uid = user?.uid ?? null;
  const enabled = Boolean(uid && readFirebaseConfig().apiKey);

  useEffect(() => {
    if (!uid || !readFirebaseConfig().apiKey) return;
    const { db } = getFirebaseServices();
    return onSnapshot(
      collection(db, 'users', uid, 'labels'),
      (snap) => {
        const items: TaskLabel[] = [];
        for (const docSnap of snap.docs) {
          const data = docSnap.data({ serverTimestamps: 'estimate' });
          const parsed = labelSchema.safeParse({
            id: docSnap.id,
            name: data.name,
            color: data.color,
          });
          if (parsed.success) items.push(parsed.data);
        }
        items.sort((a, b) => a.name.localeCompare(b.name));
        queryClient.setQueryData(labelsQueryKey(uid), items);
      },
      () => {},
    );
  }, [uid, queryClient]);

  const query = useQuery<TaskLabel[]>({
    queryKey: uid ? labelsQueryKey(uid) : ['labels', '__signed_out__'],
    queryFn: () => [],
    enabled,
  });

  const labels = uid ? (query.data ?? []) : [];

  function addLabel(name: string, color: string) {
    if (!uid || !name.trim()) return;
    const { db } = getFirebaseServices();
    const ref = doc(collection(db, 'users', uid, 'labels'));
    void setDoc(ref, { name: name.trim(), color }).catch(() => {});
  }

  function updateLabel(id: string, patch: Partial<Pick<TaskLabel, 'name' | 'color'>>) {
    if (!uid) return;
    const { db } = getFirebaseServices();
    void updateDoc(doc(db, 'users', uid, 'labels', id), patch).catch(() => {});
  }

  function deleteLabel(id: string) {
    if (!uid) return;
    const { db } = getFirebaseServices();
    void deleteDoc(doc(db, 'users', uid, 'labels', id)).catch(() => {});
  }

  return { labels, addLabel, updateLabel, deleteLabel };
}

export function useStatuses() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const uid = user?.uid ?? null;
  const enabled = Boolean(uid && readFirebaseConfig().apiKey);

  useEffect(() => {
    if (!uid || !readFirebaseConfig().apiKey) return;
    const { db } = getFirebaseServices();
    return onSnapshot(
      collection(db, 'users', uid, 'statuses'),
      (snap) => {
        const items: TaskStatus[] = [];
        for (const docSnap of snap.docs) {
          const data = docSnap.data({ serverTimestamps: 'estimate' });
          const parsed = statusSchema.safeParse({
            id: docSnap.id,
            name: data.name,
            color: data.color,
            rank: data.rank,
            kind: data.kind,
          });
          if (parsed.success) items.push(parsed.data);
        }
        items.sort((a, b) => compareRanks(a.rank, b.rank));
        queryClient.setQueryData(statusesQueryKey(uid), items);
      },
      () => {},
    );
  }, [uid, queryClient]);

  const query = useQuery<TaskStatus[]>({
    queryKey: uid ? statusesQueryKey(uid) : ['statuses', '__signed_out__'],
    queryFn: () => [],
    enabled,
  });

  const statuses = uid ? (query.data ?? []) : [];

  function currentList(): TaskStatus[] {
    if (!uid) return [];
    return queryClient.getQueryData<TaskStatus[]>(statusesQueryKey(uid)) ?? statuses;
  }

  function seedDefaultStatuses() {
    if (!uid) return;
    const { db } = getFirebaseServices();
    const batch = writeBatch(db);
    for (const status of DEFAULT_STATUSES) {
      const ref = doc(collection(db, 'users', uid, 'statuses'));
      batch.set(ref, status);
    }
    void batch.commit().catch(() => {});
  }

  function addStatus(name: string, color: string, kind: StatusKind) {
    if (!uid || !name.trim()) return;
    const { db } = getFirebaseServices();
    const list = currentList();
    const lastRank = list.length > 0 ? list[list.length - 1].rank : null;
    const ref = doc(collection(db, 'users', uid, 'statuses'));
    void setDoc(ref, {
      name: name.trim(),
      color,
      rank: generateKeyBetween(lastRank, null),
      kind,
    }).catch(() => {});
  }

  function updateStatus(
    id: string,
    patch: Partial<Pick<TaskStatus, 'name' | 'color' | 'kind' | 'rank'>>,
  ) {
    if (!uid) return;
    const { db } = getFirebaseServices();
    void updateDoc(doc(db, 'users', uid, 'statuses', id), patch).catch(() => {});
  }

  function moveStatus(id: string, direction: -1 | 1) {
    if (!uid) return;
    const list = currentList();
    const idx = list.findIndex((s) => s.id === id);
    const swapIdx = idx + direction;
    if (idx === -1 || swapIdx < 0 || swapIdx >= list.length) return;
    const rest = list.filter((s) => s.id !== id);
    const prevRank = swapIdx > 0 ? rest[swapIdx - 1].rank : null;
    const nextRank = swapIdx < rest.length ? rest[swapIdx].rank : null;
    updateStatus(id, { rank: generateKeyBetween(prevRank, nextRank) });
  }

  function deleteStatus(id: string) {
    if (!uid) return;
    const { db } = getFirebaseServices();
    void deleteDoc(doc(db, 'users', uid, 'statuses', id)).catch(() => {});
  }

  return { statuses, seedDefaultStatuses, addStatus, updateStatus, moveStatus, deleteStatus };
}
