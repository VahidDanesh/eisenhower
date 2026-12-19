import { z } from 'zod';
import { TASK_ID_MAX_LENGTH, taskRankSchema } from './tasks';

export const STATUS_KINDS = ['todo', 'doing', 'done'] as const;
export const statusKindSchema = z.enum(STATUS_KINDS);
export type StatusKind = z.infer<typeof statusKindSchema>;

export const hexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export const SWATCH_COLORS = [
  '#b91c1c',
  '#0f766e',
  '#b45309',
  '#475569',
  '#2563eb',
  '#7c3aed',
  '#db2777',
  '#15803d',
] as const;

export const labelSchema = z
  .object({
    id: z.string().min(1).max(TASK_ID_MAX_LENGTH),
    name: z.string().trim().min(1).max(40),
    color: hexColorSchema,
  })
  .strict();
export type TaskLabel = z.infer<typeof labelSchema>;

export const statusSchema = z
  .object({
    id: z.string().min(1).max(TASK_ID_MAX_LENGTH),
    name: z.string().trim().min(1).max(40),
    color: hexColorSchema,
    rank: taskRankSchema,
    kind: statusKindSchema,
  })
  .strict();
export type TaskStatus = z.infer<typeof statusSchema>;

export const DEFAULT_STATUSES: ReadonlyArray<Omit<TaskStatus, 'id'>> = [
  { name: 'To do', color: '#475569', rank: 'a0', kind: 'todo' },
  { name: 'Doing', color: '#0f766e', rank: 'a1', kind: 'doing' },
  { name: 'Done', color: '#15803d', rank: 'a2', kind: 'done' },
];
