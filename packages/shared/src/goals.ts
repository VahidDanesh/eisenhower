import { z } from 'zod';
import {
  TASK_DESCRIPTION_MAX_LENGTH,
  TASK_ID_MAX_LENGTH,
  TASK_LABEL_IDS_MAX,
  TASK_TITLE_MAX_LENGTH,
  optionalEntityIdSchema,
  plainDateSchema,
  taskRankSchema,
  taskTitleSchema,
  type Task,
} from './tasks';

export const quarterKeySchema = z.string().regex(/^\d{4}-Q[1-4]$/);

export function quarterKeyFromYearMonth(year: number, month: number): string {
  const quarter = Math.floor((month - 1) / 3) + 1;
  return `${year}-Q${quarter}`;
}

export const goalSchema = z
  .object({
    id: z.string().min(1),
    title: taskTitleSchema,
    description: z.string().max(TASK_DESCRIPTION_MAX_LENGTH),
    quarter: quarterKeySchema,
    rank: taskRankSchema,
    statusId: optionalEntityIdSchema,
    labelIds: z.array(z.string().min(1).max(TASK_ID_MAX_LENGTH)).max(TASK_LABEL_IDS_MAX),
    dueDate: plainDateSchema.nullable(),
    completedAt: z.date().nullable(),
    createdAt: z.date().nullable(),
    updatedAt: z.date().nullable(),
  })
  .strict();
export type Goal = z.infer<typeof goalSchema>;

export const GOAL_TITLE_MAX_LENGTH = TASK_TITLE_MAX_LENGTH;

export function goalProgress(
  goalId: string,
  tasks: Pick<Task, 'goalId' | 'completedAt'>[],
): { done: number; total: number; percent: number } {
  let total = 0;
  let done = 0;
  for (const task of tasks) {
    if (task.goalId !== goalId) continue;
    total += 1;
    if (task.completedAt) done += 1;
  }
  return {
    done,
    total,
    percent: total === 0 ? 0 : Math.round((done / total) * 100),
  };
}
