import {
  createTaskInputSchema,
  quadrantIdSchema,
  quarterKeySchema,
  updateTaskInputSchema,
} from '@app/shared';
import { createMcpHandler } from 'mcp-handler';
import { z } from 'zod';
import {
  completeTask,
  createGoal,
  createTask,
  listGoals,
  listLabels,
  listTasks,
  moveTask,
  updateTask,
} from './service';

// MCP tool schemas must convert to JSON Schema, which has no Date type. Ranks and source are internal.
const internalFields = {
  rank: true,
  boardRank: true,
  remindAt: true,
  remindedAt: true,
  delegatedTo: true,
} as const;
const createTaskFields = createTaskInputSchema.omit({ ...internalFields, source: true });
const updateTaskFields = updateTaskInputSchema.omit({ ...internalFields, completedAt: true });

const jsonResult = (data: unknown) => ({
  content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }],
});

/** Creates a stateless MCP request handler scoped to one authenticated President uid. */
export function createUserMcpHandler(uid: string) {
  return createMcpHandler(
    (server) => {
      server.registerTool(
        'list_tasks',
        {
          description: 'List open tasks, optionally filtered by quadrant or inbox.',
          inputSchema: z.object({
            quadrant: z.union([quadrantIdSchema, z.literal('inbox')]).optional(),
          }),
        },
        async ({ quadrant }) => jsonResult(await listTasks(uid, quadrant)),
      );

      server.registerTool(
        'create_task',
        {
          description: 'Create a new task in a quadrant or inbox.',
          inputSchema: createTaskFields,
        },
        async (input) => jsonResult(await createTask(uid, input)),
      );

      server.registerTool(
        'update_task',
        {
          description: 'Update fields on an existing task.',
          inputSchema: z.object({ taskId: z.string().min(1), patch: updateTaskFields }),
        },
        async ({ taskId, patch }) => {
          const updated = await updateTask(uid, taskId, patch);
          return updated
            ? jsonResult(updated)
            : { isError: true, content: [{ type: 'text', text: 'Task not found' }] };
        },
      );

      server.registerTool(
        'move_task',
        {
          description: 'Move a task to the top of another quadrant (or null for inbox).',
          inputSchema: z.object({
            taskId: z.string().min(1),
            quadrant: quadrantIdSchema.nullable(),
          }),
        },
        async ({ taskId, quadrant }) => {
          const moved = await moveTask(uid, taskId, quadrant);
          return moved
            ? jsonResult(moved)
            : { isError: true, content: [{ type: 'text', text: 'Task not found' }] };
        },
      );

      server.registerTool(
        'complete_task',
        {
          description: 'Mark a task complete or reopen it.',
          inputSchema: z.object({
            taskId: z.string().min(1),
            completed: z.boolean().default(true),
          }),
        },
        async ({ taskId, completed }) => {
          const updated = await completeTask(uid, taskId, completed);
          return updated
            ? jsonResult(updated)
            : { isError: true, content: [{ type: 'text', text: 'Task not found' }] };
        },
      );

      server.registerTool(
        'list_goals',
        {
          description: 'List goals, optionally filtered by quarter (e.g. 2026-Q4).',
          inputSchema: z.object({ quarter: quarterKeySchema.optional() }),
        },
        async ({ quarter }) => jsonResult(await listGoals(uid, quarter)),
      );

      server.registerTool(
        'create_goal',
        {
          description: 'Create a new quarterly goal.',
          inputSchema: z.object({
            title: z.string().trim().min(1).max(500),
            quarter: quarterKeySchema,
          }),
        },
        async ({ title, quarter }) => jsonResult(await createGoal(uid, title, quarter)),
      );

      server.registerTool(
        'list_labels',
        {
          description: 'List user labels.',
          inputSchema: z.object({}),
        },
        async () => jsonResult(await listLabels(uid)),
      );
    },
    { serverInfo: { name: 'eisenhower', version: '1.0.0' } },
  );
}
