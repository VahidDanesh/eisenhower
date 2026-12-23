import { z } from 'zod';

export const QUADRANT_IDS = ['doFirst', 'schedule', 'delegate', 'dontDo'] as const;
export const quadrantIdSchema = z.enum(QUADRANT_IDS);
export type QuadrantId = z.infer<typeof quadrantIdSchema>;

export const TASK_SOURCES = ['app', 'api'] as const;
export const taskSourceSchema = z.enum(TASK_SOURCES);
export type TaskSource = z.infer<typeof taskSourceSchema>;

export const TASK_TITLE_MAX_LENGTH = 500;
export const TASK_DESCRIPTION_MAX_LENGTH = 20_000;
export const TASK_RANK_MAX_LENGTH = 128;
export const TASK_ID_MAX_LENGTH = 128;
export const TASK_LABEL_IDS_MAX = 50;
export const TASK_STEPS_MAX = 20;
export const TASK_STEP_TEXT_MAX_LENGTH = 120;

export const taskStepSchema = z
  .object({
    id: z.string().min(1).max(TASK_ID_MAX_LENGTH),
    text: z.string().trim().min(1).max(TASK_STEP_TEXT_MAX_LENGTH),
    done: z.boolean(),
  })
  .strict();
export type TaskStep = z.infer<typeof taskStepSchema>;

/** YYYY-MM-DD, and a day that exists: 2026-02-30 would crash the pages that show it. */
export const plainDateSchema = z.iso.date();
export const taskTitleSchema = z.string().trim().min(1).max(TASK_TITLE_MAX_LENGTH);
export const taskRankSchema = z.string().min(1).max(TASK_RANK_MAX_LENGTH);

/** Compares fractional-indexing keys in ASCII/UTF-16 code-unit order (not localeCompare). */
export function compareRanks(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}
export const optionalEntityIdSchema = z.string().min(1).max(TASK_ID_MAX_LENGTH).nullable();

export const delegatedToSchema = z
  .object({
    email: z.email().max(320),
    at: z.date(),
  })
  .strict();
export type DelegatedTo = z.infer<typeof delegatedToSchema>;

export const taskSchema = z
  .object({
    id: z.string().min(1),
    title: taskTitleSchema,
    quadrant: quadrantIdSchema.nullable(),
    rank: taskRankSchema,
    boardRank: taskRankSchema,
    statusId: optionalEntityIdSchema,
    labelIds: z.array(z.string().min(1).max(TASK_ID_MAX_LENGTH)).max(TASK_LABEL_IDS_MAX),
    goalId: optionalEntityIdSchema,
    description: z.string().max(TASK_DESCRIPTION_MAX_LENGTH),
    dueDate: plainDateSchema.nullable(),
    today: plainDateSchema.nullable(),
    steps: z.array(taskStepSchema).max(TASK_STEPS_MAX),
    remindAt: z.date().nullable(),
    remindedAt: z.date().nullable(),
    delegatedTo: delegatedToSchema.nullable(),
    completedAt: z.date().nullable(),
    createdAt: z.date().nullable(),
    updatedAt: z.date().nullable(),
    source: taskSourceSchema,
  })
  .strict();
export type Task = z.infer<typeof taskSchema>;

export const createTaskInputSchema = z
  .object({
    title: taskTitleSchema,
    quadrant: quadrantIdSchema.nullable().default('doFirst'),
    rank: taskRankSchema.default('a0'),
    boardRank: taskRankSchema.default('a0'),
    statusId: optionalEntityIdSchema.default(null),
    labelIds: z
      .array(z.string().min(1).max(TASK_ID_MAX_LENGTH))
      .max(TASK_LABEL_IDS_MAX)
      .default([]),
    goalId: optionalEntityIdSchema.default(null),
    description: z.string().max(TASK_DESCRIPTION_MAX_LENGTH).default(''),
    dueDate: plainDateSchema.nullable().default(null),
    today: plainDateSchema.nullable().default(null),
    steps: z.array(taskStepSchema).max(TASK_STEPS_MAX).default([]),
    remindAt: z.date().nullable().default(null),
    remindedAt: z.date().nullable().default(null),
    delegatedTo: delegatedToSchema.nullable().default(null),
    source: taskSourceSchema.default('app'),
  })
  .strict();
export type CreateTaskInput = z.input<typeof createTaskInputSchema>;

export const updateTaskInputSchema = z
  .object({
    title: taskTitleSchema,
    quadrant: quadrantIdSchema.nullable(),
    rank: taskRankSchema,
    boardRank: taskRankSchema,
    statusId: optionalEntityIdSchema,
    labelIds: z.array(z.string().min(1).max(TASK_ID_MAX_LENGTH)).max(TASK_LABEL_IDS_MAX),
    goalId: optionalEntityIdSchema,
    description: z.string().max(TASK_DESCRIPTION_MAX_LENGTH),
    dueDate: plainDateSchema.nullable(),
    today: plainDateSchema.nullable(),
    steps: z.array(taskStepSchema).max(TASK_STEPS_MAX),
    remindAt: z.date().nullable(),
    remindedAt: z.date().nullable(),
    delegatedTo: delegatedToSchema.nullable(),
    completedAt: z.date().nullable(),
  })
  .partial()
  .strict();
export type UpdateTaskInput = z.infer<typeof updateTaskInputSchema>;

export const moveTaskInputSchema = z
  .object({
    taskId: z.string().min(1),
    quadrant: quadrantIdSchema.nullable(),
    rank: taskRankSchema,
  })
  .strict();
export type MoveTaskInput = z.infer<typeof moveTaskInputSchema>;
