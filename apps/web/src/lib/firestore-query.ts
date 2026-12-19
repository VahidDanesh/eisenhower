import { useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import {
  onSnapshot,
  Timestamp,
  type DocumentData,
  type Firestore,
  type Query,
  type SnapshotMetadata,
} from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { useAuth } from '@/features/auth/auth-context';
import { getFirebaseServices, readFirebaseConfig } from './firebase';

export function toDateOrNull(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  return null;
}

export interface CollectionState<T> {
  items: T[];
  isLoading: boolean;
  error: Error | null;
  isFromCache: boolean;
  hasPendingWrites: boolean;
}

const EMPTY_META = {
  uid: '',
  hasSnapshot: false,
  fromCache: false,
  hasPendingWrites: false,
  error: null as Error | null,
};

/** Shared Firestore onSnapshot + TanStack Query hook using estimated server timestamps. */
export function useFirestoreCollection<T>(
  queryKey: QueryKey,
  buildQuery: (db: Firestore, uid: string) => Query<DocumentData>,
  parse: (id: string, data: DocumentData) => T | null,
  options?: {
    enabled?: boolean;
    sort?: (items: T[]) => T[];
    includeMetadata?: boolean;
    onData?: (items: T[], uid: string) => void;
  },
): CollectionState<T> {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const uid = user?.uid ?? null;
  const active = Boolean(uid && readFirebaseConfig().apiKey && (options?.enabled ?? true));
  const keyStr = JSON.stringify(queryKey);
  const [meta, setMeta] = useState(EMPTY_META);

  useEffect(() => {
    if (!active || !uid) return;
    const { db } = getFirebaseServices();
    const handle = (snap: {
      docs: Array<{ id: string; data: (opts?: { serverTimestamps: 'estimate' }) => DocumentData }>;
      metadata: SnapshotMetadata;
    }) => {
      const parsed: T[] = [];
      for (const docSnap of snap.docs) {
        const item = parse(docSnap.id, docSnap.data({ serverTimestamps: 'estimate' }));
        if (item !== null) parsed.push(item);
      }
      const next = options?.sort ? options.sort(parsed) : parsed;
      queryClient.setQueryData(queryKey, next);
      options?.onData?.(next, uid);
      setMeta({
        uid: keyStr,
        hasSnapshot: true,
        fromCache: snap.metadata.fromCache,
        hasPendingWrites: snap.metadata.hasPendingWrites,
        error: null,
      });
    };
    const onError = (err: Error) =>
      setMeta({
        uid: keyStr,
        hasSnapshot: true,
        fromCache: false,
        hasPendingWrites: false,
        error: err,
      });
    const q = buildQuery(db, uid);
    return options?.includeMetadata
      ? onSnapshot(q, { includeMetadataChanges: true }, handle, onError)
      : onSnapshot(q, handle, onError);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, uid, keyStr, queryClient]);

  const q = useQuery<T[]>({ queryKey, queryFn: () => [], enabled: active });
  const m = meta.uid === keyStr ? meta : EMPTY_META;
  return {
    items: active ? (q.data ?? []) : [],
    isLoading: active ? !m.hasSnapshot && !m.error && q.data === undefined : false,
    error: m.error ?? q.error ?? null,
    isFromCache: m.fromCache,
    hasPendingWrites: m.hasPendingWrites,
  };
}
