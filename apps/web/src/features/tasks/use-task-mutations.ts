import {
  moveTaskInputSchema,
  type CreateTaskInput,
  type MoveTaskInput,
  type Task,
  type UpdateTaskInput,
} from '@app/shared';
import { useMutation } from '@tanstack/react-query';
import { deleteDoc, doc, serverTimestamp, setDoc, Timestamp, updateDoc } from 'firebase/firestore';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/features/auth/auth-context';
import { getFirebaseServices } from '@/lib/firebase';
import { buildTaskCreateDoc, buildTaskUpdateDoc, taskDocRef, tasksCollection } from './tasks-query';

export function useTaskMutations() {
  const { user } = useAuth();
  const { t } = useTranslation();

  function requireContext() {
    if (!user) {
      throw new Error('tasks/not-authenticated');
    }
    return { uid: user.uid, db: getFirebaseServices().db };
  }

  function handleWriteError(errorKey: string) {
    return () => {
      toast.error(t(errorKey));
    };
  }

  const createTask = useMutation({
    mutationFn: async (input: CreateTaskInput) => {
      const { uid, db } = requireContext();
      const ref = doc(tasksCollection(db, uid));
      const payload = buildTaskCreateDoc(input);
      // Fire-and-forget so offline writes return immediately via local cache.
      void setDoc(ref, payload).catch(handleWriteError('matrix.addError'));
      return ref.id;
    },
  });

  const restoreDeletedTask = useMutation({
    mutationFn: async (task: Task) => {
      const { uid, db } = requireContext();
      const ref = taskDocRef(db, uid, task.id);
      const payload = {
        title: task.title,
        quadrant: task.quadrant,
        rank: task.rank,
        boardRank: task.boardRank,
        statusId: task.statusId,
        labelIds: task.labelIds,
        goalId: task.goalId,
        description: task.description,
        dueDate: task.dueDate,
        delegatedTo: task.delegatedTo
          ? { email: task.delegatedTo.email, at: Timestamp.fromDate(task.delegatedTo.at) }
          : null,
        completedAt: task.completedAt ? Timestamp.fromDate(task.completedAt) : null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        source: 'app' as const,
      };
      void setDoc(ref, payload).catch(handleWriteError('matrix.restoreError'));
    },
  });

  const updateTask = useMutation({
    mutationFn: async ({ taskId, patch }: { taskId: string; patch: UpdateTaskInput }) => {
      const { uid, db } = requireContext();
      void updateDoc(taskDocRef(db, uid, taskId), buildTaskUpdateDoc(patch)).catch(
        handleWriteError('matrix.renameError'),
      );
    },
  });

  const moveTask = useMutation({
    mutationFn: async (input: MoveTaskInput) => {
      const { uid, db } = requireContext();
      const parsed = moveTaskInputSchema.parse(input);
      void updateDoc(taskDocRef(db, uid, parsed.taskId), {
        quadrant: parsed.quadrant,
        rank: parsed.rank,
        updatedAt: serverTimestamp(),
      }).catch(handleWriteError('matrix.moveError'));
    },
  });

  const completeTask = useMutation({
    mutationFn: async ({ taskId, completed }: { taskId: string; completed: boolean }) => {
      const { uid, db } = requireContext();
      void updateDoc(taskDocRef(db, uid, taskId), {
        completedAt: completed ? serverTimestamp() : null,
        updatedAt: serverTimestamp(),
      }).catch(handleWriteError('matrix.completeError'));
    },
  });

  const deleteTask = useMutation({
    mutationFn: async (taskId: string) => {
      const { uid, db } = requireContext();
      void deleteDoc(taskDocRef(db, uid, taskId)).catch(handleWriteError('matrix.deleteError'));
    },
  });

  return { createTask, restoreDeletedTask, updateTask, moveTask, completeTask, deleteTask };
}
