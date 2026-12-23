import { z } from 'zod';
import {
  delegatedToSchema,
  optionalEntityIdSchema,
  plainDateSchema,
  quadrantIdSchema,
  TASK_DESCRIPTION_MAX_LENGTH,
  TASK_ID_MAX_LENGTH,
  TASK_LABEL_IDS_MAX,
  TASK_STEPS_MAX,
  taskRankSchema,
  taskSourceSchema,
  taskStepSchema,
  taskTitleSchema,
} from './tasks';
import { goalSchema } from './goals';
import { labelSchema, statusSchema } from './taxonomy';
import { FOCUS_MAX_SECONDS } from './focus';

const isoDateString = z.iso.datetime();

export const backupTaskSchema = z
  .object({
    id: z.string().min(1).max(TASK_ID_MAX_LENGTH),
    title: taskTitleSchema,
    quadrant: quadrantIdSchema.nullable(),
    rank: taskRankSchema,
    boardRank: taskRankSchema,
    statusId: optionalEntityIdSchema,
    labelIds: z.array(z.string().min(1).max(TASK_ID_MAX_LENGTH)).max(TASK_LABEL_IDS_MAX),
    goalId: optionalEntityIdSchema,
    description: z.string().max(TASK_DESCRIPTION_MAX_LENGTH),
    dueDate: plainDateSchema.nullable(),
    today: plainDateSchema.nullable().default(null),
    steps: z.array(taskStepSchema).max(TASK_STEPS_MAX).default([]),
    remindAt: isoDateString.nullable().default(null),
    remindedAt: isoDateString.nullable().default(null),
    delegatedTo: z.object({ email: delegatedToSchema.shape.email, at: isoDateString }).nullable(),
    completedAt: isoDateString.nullable(),
    createdAt: isoDateString.nullable(),
    updatedAt: isoDateString.nullable(),
    source: taskSourceSchema,
  })
  .strict();

export const backupFocusSessionSchema = z
  .object({
    id: z.string().min(1).max(TASK_ID_MAX_LENGTH),
    taskId: z.string().min(1).max(TASK_ID_MAX_LENGTH),
    startedAt: isoDateString,
    plannedSec: z.number().int().min(1).max(FOCUS_MAX_SECONDS),
    actualSec: z.number().int().min(0).max(FOCUS_MAX_SECONDS),
    finished: z.boolean(),
  })
  .strict();

export const backupStatsEntrySchema = z
  .object({
    created: z.number().min(0).optional(),
    focusSec: z.number().min(0).optional(),
    completed: z
      .object({
        doFirst: z.number().min(0).optional(),
        schedule: z.number().min(0).optional(),
        delegate: z.number().min(0).optional(),
        dontDo: z.number().min(0).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const backupSchema = z
  .object({
    version: z.literal(1),
    exportedAt: isoDateString,
    tasks: z.array(backupTaskSchema),
    focusSessions: z.array(backupFocusSessionSchema).default([]),
    stats: z.record(plainDateSchema, backupStatsEntrySchema).default({}),
    // Older backups do not have these.
    labels: z.array(labelSchema).default([]),
    statuses: z.array(statusSchema).default([]),
    goals: z
      .array(
        goalSchema
          .omit({ createdAt: true, updatedAt: true })
          .extend({ completedAt: isoDateString.nullable() }),
      )
      .default([]),
    notes: z
      .array(
        z
          .object({
            id: z.string().min(1).max(TASK_ID_MAX_LENGTH),
            taskId: z.string().min(1).max(TASK_ID_MAX_LENGTH),
            body: z.string().min(1).max(5000),
          })
          .strict(),
      )
      .default([]),
  })
  .strict();

export type BackupPayload = z.infer<typeof backupSchema>;
export type BackupTask = z.infer<typeof backupTaskSchema>;
export type BackupFocusSession = z.infer<typeof backupFocusSessionSchema>;
export type BackupStatsEntry = z.infer<typeof backupStatsEntrySchema>;

export function parseBackupJson(raw: string): BackupPayload {
  return backupSchema.parse(JSON.parse(raw));
}
