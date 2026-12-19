import {
  moveTaskInputSchema,
  type CreateTaskInput,
  type MoveTaskInput,
  type UpdateTaskInput,
} from '@app/shared';
import { useMutation } from '@tanstack/react-query';
import { addDoc, deleteDoc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { useAuth } from '@/features/auth/auth-context';
import { getFirebaseServices } from '@/lib/firebase';
import { buildTaskCreateDoc, buildTaskUpdateDoc, taskDocRef, tasksCollection } from './tasks-query';

export function useTaskMutations() {
  const { user } = useAuth();

  function requireContext() {
    if (!user) {
      throw new Error('tasks/not-authenticated');
    }
    return { uid: user.uid, db: getFirebaseServices().db };
  }

  const createTask = useMutation({
    mutationFn: async (input: CreateTaskInput) => {
      const { uid, db } = requireContext();
      const docRef = await addDoc(tasksCollection(db, uid), buildTaskCreateDoc(input));
      return docRef.id;
    },
  });

  const updateTask = useMutation({
    mutationFn: async ({ taskId, patch }: { taskId: string; patch: UpdateTaskInput }) => {
      const { uid, db } = requireContext();
      await updateDoc(taskDocRef(db, uid, taskId), buildTaskUpdateDoc(patch));
    },
  });

  const moveTask = useMutation({
    mutationFn: async (input: MoveTaskInput) => {
      const { uid, db } = requireContext();
      const parsed = moveTaskInputSchema.parse(input);
      await updateDoc(taskDocRef(db, uid, parsed.taskId), {
        quadrant: parsed.quadrant,
        rank: parsed.rank,
        updatedAt: serverTimestamp(),
      });
    },
  });

  const completeTask = useMutation({
    mutationFn: async ({ taskId, completed }: { taskId: string; completed: boolean }) => {
      const { uid, db } = requireContext();
      await updateDoc(taskDocRef(db, uid, taskId), {
        completedAt: completed ? serverTimestamp() : null,
        updatedAt: serverTimestamp(),
      });
    },
  });

  const deleteTask = useMutation({
    mutationFn: async (taskId: string) => {
      const { uid, db } = requireContext();
      await deleteDoc(taskDocRef(db, uid, taskId));
    },
  });

  return { createTask, updateTask, moveTask, completeTask, deleteTask };
}
