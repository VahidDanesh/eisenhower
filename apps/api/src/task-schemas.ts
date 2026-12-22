import { createTaskInputSchema, updateTaskInputSchema } from '@app/shared';
import { z } from '@hono/zod-openapi';

// JSON has no Date type, so REST and MCP take ISO strings. Ranks, remindedAt and source are internal.
const internalFields = {
  rank: true,
  boardRank: true,
  remindedAt: true,
  delegatedTo: true,
} as const;

const isoDateTime = z.iso.datetime({ offset: true });
const remindAt = isoDateTime
  .transform((value) => new Date(value))
  .nullable()
  .optional()
  .describe(
    "Push reminder time with the user's UTC offset, e.g. 2026-12-23T09:00:00-05:00. Null clears it.",
  );

export const createTaskBody = createTaskInputSchema
  .omit({ ...internalFields, source: true })
  .extend({ remindAt });

export const updateTaskBody = updateTaskInputSchema
  .omit({ ...internalFields, completedAt: true })
  .extend({ remindAt });

export const completedTasksQuery = z.object({
  since: isoDateTime
    .optional()
    .describe('Only tasks completed at or after this time, e.g. 2026-12-21T00:00:00-05:00.'),
});
