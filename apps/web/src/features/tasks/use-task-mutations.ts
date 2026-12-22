import {
  compareRanks,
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
import { generateKeyBetween } from 'fractional-indexing';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/auth-context';
import { getFirebaseServices } from '@/lib/firebase';
import {
  buildTaskCreateDoc,
  buildTaskUpdateDoc,
  taskDocRef,
  tasksCollection,
  tasksQueryKey,
} from './tasks-query';
import { completedCountQueryKey } from './use-completed-tasks';
import { goalTotalCountKey } from '@/features/goals/use-goals';

export function bumpGoalTotal(
  queryClient: ReturnType<typeof useQueryClient>,
  uid: string,
  goalId: string,
  delta: number,
) {
  queryClient.setQueryData<number | null>(goalTotalCountKey(uid, goalId), (prev) =>
    Math.max(0, (typeof prev === 'number' ? prev : 0) + delta),
  );
}

export function bumpInsightsCompleted(
  queryClient: ReturnType<typeof useQueryClient>,
  uid: string,
  quadrant: QuadrantId,
  delta: number,
) {
  const today = todayDateKey();
  queryClient.setQueriesData<Record<string, { completed?: Partial<Record<QuadrantId, number>> }>>(
    { queryKey: ['insights', uid] },
    (prev) => {
      if (!prev) return prev;
      const entry = prev[today] ?? {};
      const comp = entry.completed ?? {};
      return {
        ...prev,
        [today]: {
          ...entry,
          completed: { ...comp, [quadrant]: Math.max(0, Number(comp[quadrant] ?? 0) + delta) },
        },
      };
    },
  );
}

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
      const tasks = queryClient.getQueryData<Task[]>(tasksQueryKey(uid)) ?? [];
      const firstBoardRank = tasks.map((task) => task.boardRank).sort(compareRanks)[0];
      const boardRank = generateKeyBetween(null, firstBoardRank);
      void setDoc(ref, buildTaskCreateDoc({ ...input, boardRank })).catch(onErr('matrix.addError'));
      void setDoc(
        doc(db, 'users', uid, 'stats', todayDateKey()),
        { created: increment(1) },
        { merge: true },
      ).catch(() => {});
      if (input.goalId) {
        bumpGoalTotal(queryClient, uid, input.goalId, 1);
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
          today: task.today,
          steps: task.steps,
          remindAt: task.remindAt,
          remindedAt: task.remindedAt,
          delegatedTo: task.delegatedTo,
          source: 'app',
        }),
        completedAt: task.completedAt ? Timestamp.fromDate(task.completedAt) : null,
      };
      void setDoc(taskDocRef(db, uid, task.id), payload).catch(onErr('matrix.restoreError'));
    },
  });

  const updateTask = useMutation({
    mutationFn: async ({
      taskId,
      patch,
      prevGoalId,
    }: {
      taskId: string;
      patch: UpdateTaskInput;
      prevGoalId?: string | null;
    }) => {
      const { uid, db } = ctx();
      void updateDoc(taskDocRef(db, uid, taskId), buildTaskUpdateDoc(patch)).catch(
        onErr('matrix.renameError'),
      );
      if ('goalId' in patch && patch.goalId !== prevGoalId) {
        if (prevGoalId) bumpGoalTotal(queryClient, uid, prevGoalId, -1);
        if (patch.goalId) bumpGoalTotal(queryClient, uid, patch.goalId, 1);
        if (prevGoalId === undefined) {
          void queryClient.invalidateQueries({ queryKey: ['goals', uid, 'totalCount'] });
        }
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
        bumpInsightsCompleted(queryClient, uid, quadrant, completed ? 1 : -1);
        if (completed) {
          void setDoc(
            doc(db, 'users', uid, 'stats', todayDateKey()),
            { completed: { [quadrant]: increment(1) } },
            { merge: true },
          )
            .then(() => queryClient.invalidateQueries({ queryKey: ['insights', uid] }))
            .catch(() => {});
        } else {
          void queryClient.invalidateQueries({ queryKey: ['insights', uid] });
        }
      } else {
        void queryClient.invalidateQueries({ queryKey: ['insights', uid] });
      }
    },
  });

  const deleteTask = useMutation({
    mutationFn: async (arg: string | { taskId: string; goalId?: string | null }) => {
      const { uid, db } = ctx();
      const taskId = typeof arg === 'string' ? arg : arg.taskId;
      const goalId = typeof arg === 'string' ? undefined : arg.goalId;
      void deleteDoc(taskDocRef(db, uid, taskId)).catch(onErr('matrix.deleteError'));
      if (goalId) {
        bumpGoalTotal(queryClient, uid, goalId, -1);
      } else {
        void queryClient.invalidateQueries({ queryKey: ['goals', uid, 'totalCount'] });
      }
      void queryClient.invalidateQueries({ queryKey: ['insights', uid] });
    },
  });

  return { createTask, restoreDeletedTask, updateTask, moveTask, completeTask, deleteTask };
}
