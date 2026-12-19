import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  orderBy,
  query,
  serverTimestamp,
} from 'firebase/firestore';
import { useAuth } from '@/features/auth/auth-context';
import { getFirebaseServices } from '@/lib/firebase';
import { toDateOrNull, useFirestoreCollection } from '@/lib/firestore-query';

export interface TaskNote {
  id: string;
  body: string;
  createdAt: Date | null;
}

export function useTaskNotes(taskId: string | null) {
  const { user } = useAuth();
  const uid = user?.uid ?? null;
  const res = useFirestoreCollection<TaskNote>(
    ['notes', uid ?? '__signed_out__', taskId ?? ''],
    (db, id) =>
      query(collection(db, 'users', id, 'tasks', taskId!, 'notes'), orderBy('createdAt', 'asc')),
    (id, data) => ({ id, body: String(data.body ?? ''), createdAt: toDateOrNull(data.createdAt) }),
    { enabled: Boolean(taskId) },
  );

  const notesCol = () =>
    collection(getFirebaseServices().db, 'users', uid!, 'tasks', taskId!, 'notes');
  const addNote = (body: string) =>
    uid && taskId && body.trim()
      ? addDoc(notesCol(), { body: body.trim(), createdAt: serverTimestamp() })
      : undefined;
  const deleteNote = (noteId: string) =>
    uid && taskId ? deleteDoc(doc(notesCol(), noteId)) : undefined;

  return { notes: res.items, error: res.error, addNote, deleteNote };
}
