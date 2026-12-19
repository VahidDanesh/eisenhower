import {
  moveTaskInputSchema,
  todayDateKey,
  type CreateTaskInput,
  type MoveTaskInput,
  type QuadrantId,
  type Task,
  type UpdateTaskInput,
} from '@app/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  deleteDoc,
  doc,
  increment,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/auth-context';
import { getFirebaseServices } from '@/lib/firebase';
import { buildTaskCreateDoc, buildTaskUpdateDoc, taskDocRef, tasksCollection } from './tasks-query';
import { completedCountQueryKey } from './use-completed-tasks';

export function useTaskMutations() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  function ctx() {
    if (!user) throw new Error('tasks/not-authenticated');
    return { uid: user.uid, db: getFirebaseServices().db };
  }

  const onErr = (key: string) => () => toast.error(t(key));

  const createTask = useMutation({
    mutationFn: async (input: CreateTaskInput) => {
      const { uid, db } = ctx();
      const ref = doc(tasksCollection(db, uid));
      void setDoc(ref, buildTaskCreateDoc(input)).catch(onErr('matrix.addError'));
      void setDoc(
        doc(db, 'users', uid, 'stats', todayDateKey()),
        { created: increment(1) },
        { merge: true },
      ).catch(() => {});
      if (input.goalId) {
        void queryClient.invalidateQueries({ queryKey: ['goals', uid, 'totalCount'] });
      }
      return ref.id;
    },
  });

  const restoreDeletedTask = useMutation({
    mutationFn: async (task: Task) => {
      const { uid, db } = ctx();
      const payload = {
        ...buildTaskCreateDoc({
          title: task.title,
          quadrant: task.quadrant,
          rank: task.rank,
          boardRank: task.boardRank,
          statusId: task.statusId,
          labelIds: task.labelIds,
          goalId: task.goalId,
          description: task.description,
          dueDate: task.dueDate,
          delegatedTo: task.delegatedTo,
          source: 'app',
        }),
        completedAt: task.completedAt ? Timestamp.fromDate(task.completedAt) : null,
      };
      void setDoc(taskDocRef(db, uid, task.id), payload).catch(onErr('matrix.restoreError'));
    },
  });

  const updateTask = useMutation({
    mutationFn: async ({ taskId, patch }: { taskId: string; patch: UpdateTaskInput }) => {
      const { uid, db } = ctx();
      void updateDoc(taskDocRef(db, uid, taskId), buildTaskUpdateDoc(patch)).catch(
        onErr('matrix.renameError'),
      );
      if ('goalId' in patch) {
        void queryClient.invalidateQueries({ queryKey: ['goals', uid, 'totalCount'] });
      }
    },
  });

  const moveTask = useMutation({
    mutationFn: async (input: MoveTaskInput) => {
      const { uid, db } = ctx();
      const parsed = moveTaskInputSchema.parse(input);
      void updateDoc(taskDocRef(db, uid, parsed.taskId), {
        quadrant: parsed.quadrant,
        rank: parsed.rank,
        updatedAt: serverTimestamp(),
      }).catch(onErr('matrix.moveError'));
    },
  });

  const completeTask = useMutation({
    mutationFn: async ({
      taskId,
      completed,
      quadrant,
    }: {
      taskId: string;
      completed: boolean;
      quadrant?: QuadrantId | null;
    }) => {
      const { uid, db } = ctx();
      void updateDoc(taskDocRef(db, uid, taskId), {
        completedAt: completed ? serverTimestamp() : null,
        updatedAt: serverTimestamp(),
      }).catch(onErr('matrix.completeError'));
      if (quadrant) {
        queryClient.setQueryData<number | null>(completedCountQueryKey(uid, quadrant), (prev) =>
          Math.max(0, (typeof prev === 'number' ? prev : 0) + (completed ? 1 : -1)),
        );
        if (completed) {
          void setDoc(
            doc(db, 'users', uid, 'stats', todayDateKey()),
            { completed: { [quadrant]: increment(1) } },
            { merge: true },
          ).catch(() => {});
        }
      }
    },
  });

  const deleteTask = useMutation({
    mutationFn: async (taskId: string) => {
      const { uid, db } = ctx();
      void deleteDoc(taskDocRef(db, uid, taskId)).catch(onErr('matrix.deleteError'));
      void queryClient.invalidateQueries({ queryKey: ['goals', uid, 'totalCount'] });
    },
  });

  return { createTask, restoreDeletedTask, updateTask, moveTask, completeTask, deleteTask };
}
