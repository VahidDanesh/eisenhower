import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { useAuth } from '@/features/auth/auth-context';
import { getFirebaseServices } from '@/lib/firebase';

export interface TaskNote {
  id: string;
  body: string;
  createdAt: Date | null;
}

export function useTaskNotes(taskId: string | null) {
  const { user } = useAuth();
  const [notes, setNotes] = useState<TaskNote[]>([]);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!user || !taskId) return;
    const { db } = getFirebaseServices();
    const q = query(
      collection(db, 'users', user.uid, 'tasks', taskId, 'notes'),
      orderBy('createdAt', 'asc'),
    );
    return onSnapshot(
      q,
      (snap) => {
        setNotes(
          snap.docs.map((docSnap) => {
            const data = docSnap.data({ serverTimestamps: 'estimate' });
            return {
              id: docSnap.id,
              body: String(data.body ?? ''),
              createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toDate() : null,
            };
          }),
        );
        setError(null);
      },
      (err) => setError(err),
    );
  }, [user, taskId]);

  function addNote(body: string) {
    if (!user || !taskId) return;
    const trimmed = body.trim();
    if (!trimmed) return;
    const { db } = getFirebaseServices();
    return addDoc(collection(db, 'users', user.uid, 'tasks', taskId, 'notes'), {
      body: trimmed,
      createdAt: serverTimestamp(),
    });
  }

  function deleteNote(noteId: string) {
    if (!user || !taskId) return;
    const { db } = getFirebaseServices();
    return deleteDoc(doc(db, 'users', user.uid, 'tasks', taskId, 'notes', noteId));
  }

  return {
    notes: taskId ? notes : [],
    error: taskId ? error : null,
    addNote,
    deleteNote,
  };
}
