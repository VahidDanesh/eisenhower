import {
  DEFAULT_STATUSES,
  SWATCH_COLORS,
  compareRanks,
  labelSchema,
  statusSchema,
  type StatusKind,
  type TaskLabel,
  type TaskStatus,
} from '@app/shared';
import { useQueryClient } from '@tanstack/react-query';
import { collection, deleteDoc, doc, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { generateKeyBetween } from 'fractional-indexing';
import { useAuth } from '@/features/auth/auth-context';
import { useEntitlement } from '@/features/billing/use-entitlements';
import { getFirebaseServices } from '@/lib/firebase';
import { useFirestoreCollection } from '@/lib/firestore-query';

const docRef = (uid: string, col: string, id?: string) => {
  const c = collection(getFirebaseServices().db, 'users', uid, col);
  return id ? doc(c, id) : doc(c);
};

export function useLabels() {
  const { user } = useAuth();
  const canUseLabels = useEntitlement('statusesAndLabels');
  const uid = user?.uid ?? null;
  const res = useFirestoreCollection<TaskLabel>(
    ['labels', uid ?? '__signed_out__'],
    (db, id) => collection(db, 'users', id, 'labels'),
    (id, data) => {
      const p = labelSchema.safeParse({ id, name: data.name, color: data.color });
      return p.success ? p.data : null;
    },
    { sort: (items) => items.sort((a, b) => a.name.localeCompare(b.name)) },
  );
  const labels = res.items;

  /** Returns the id of the label with this name in any letter case, creating it if needed. */
  function addLabel(rawName: string, color: string): string | null {
    const name = rawName.trim();
    if (!uid || !name) return null;
    const key = name.toLowerCase();
    const existing = labels.find((label) => label.name.toLowerCase() === key);
    if (existing) return existing.id;
    // The name as id: adding it twice in a row writes one label, and older #tags match it.
    const canUseKey = /^[\w-]+$/.test(key) && !labels.some((label) => label.id === key);
    const ref = docRef(uid, 'labels', canUseKey ? key : undefined);
    void setDoc(ref, { name, color }).catch(() => {});
    return ref.id;
  }

  return {
    labels,
    addLabel,
    /** Names to show for these ids. On lower plans #tags have no label, so the id is the name. */
    labelNames: (ids: string[]) =>
      ids.flatMap(
        (id) => labels.find((label) => label.id === id)?.name ?? (canUseLabels ? [] : id),
      ),
    /** Turns quick-add #tags into label ids. */
    labelIdsForTags: (tags: string[]) =>
      canUseLabels
        ? tags.flatMap(
            (tag, i) =>
              addLabel(
                tag.charAt(0).toUpperCase() + tag.slice(1),
                SWATCH_COLORS[(labels.length + i) % SWATCH_COLORS.length],
              ) ?? [],
          )
        : tags,
    updateLabel: (id: string, patch: Partial<Pick<TaskLabel, 'name' | 'color'>>) =>
      uid ? void updateDoc(docRef(uid, 'labels', id), patch).catch(() => {}) : undefined,
    deleteLabel: (id: string) =>
      uid ? void deleteDoc(docRef(uid, 'labels', id)).catch(() => {}) : undefined,
  };
}

export function useStatuses() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const uid = user?.uid ?? null;
  const qKey = ['statuses', uid ?? '__signed_out__'] as const;
  const res = useFirestoreCollection<TaskStatus>(
    qKey,
    (db, id) => collection(db, 'users', id, 'statuses'),
    (id, data) => {
      const p = statusSchema.safeParse({
        id,
        name: data.name,
        color: data.color,
        rank: data.rank,
        kind: data.kind,
      });
      return p.success ? p.data : null;
    },
    { sort: (items) => items.sort((a, b) => compareRanks(a.rank, b.rank)) },
  );
  const list = () => (uid ? (qc.getQueryData<TaskStatus[]>(qKey) ?? res.items) : []);
  const updateStatus = (
    id: string,
    patch: Partial<Pick<TaskStatus, 'name' | 'color' | 'kind' | 'rank'>>,
  ) => (uid ? void updateDoc(docRef(uid, 'statuses', id), patch).catch(() => {}) : undefined);

  return {
    statuses: res.items,
    seedDefaultStatuses: () => {
      if (!uid) return;
      const batch = writeBatch(getFirebaseServices().db);
      for (const status of DEFAULT_STATUSES) batch.set(docRef(uid, 'statuses'), status);
      void batch.commit().catch(() => {});
    },
    addStatus: (name: string, color: string, kind: StatusKind) => {
      if (!uid || !name.trim()) return;
      const items = list();
      const lastRank = items.length > 0 ? items[items.length - 1].rank : null;
      void setDoc(docRef(uid, 'statuses'), {
        name: name.trim(),
        color,
        rank: generateKeyBetween(lastRank, null),
        kind,
      }).catch(() => {});
    },
    updateStatus,
    moveStatus: (id: string, dir: -1 | 1) => {
      if (!uid) return;
      const items = list();
      const idx = items.findIndex((s) => s.id === id);
      const swap = idx + dir;
      if (idx === -1 || swap < 0 || swap >= items.length) return;
      const rest = items.filter((s) => s.id !== id);
      updateStatus(id, {
        rank: generateKeyBetween(
          swap > 0 ? rest[swap - 1].rank : null,
          swap < rest.length ? rest[swap].rank : null,
        ),
      });
    },
    deleteStatus: (id: string) =>
      uid ? void deleteDoc(docRef(uid, 'statuses', id)).catch(() => {}) : undefined,
  };
}
