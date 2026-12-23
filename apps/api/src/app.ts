import { quadrantIdSchema, quarterKeySchema } from '@app/shared';
import { createRoute, OpenAPIHono, z } from '@hono/zod-openapi';
import { Scalar } from '@scalar/hono-api-reference';
import type { MiddlewareHandler } from 'hono';
import { cors } from 'hono/cors';
import { deleteAccount } from './account';
import {
  createOrRotateFeedLink,
  getFeedIcsForToken,
  hasFeedLink,
  loadExternalEvents,
} from './calendar-feeds';
import { createUserMcpHandler } from './mcp';
import { sendDueReminders, verifyCronSecret } from './reminders';
import {
  completeTask,
  createTask,
  deleteTask,
  listCompletedTasks,
  listGoals,
  listLabels,
  listTasks,
  updateTask,
} from './service';
import {
  completedTasksQuery,
  completeTaskBody,
  createTaskBody,
  updateTaskBody,
} from './task-schemas';
import {
  createApiTokenRecord,
  listApiTokens,
  revokeApiToken,
  verifyBearerApiToken,
  verifyFirebaseIdToken,
} from './tokens';

type Env = { Variables: { uid: string } };
const errorSchema = z.object({ error: z.string() });
const taskIdParam = z.object({ id: z.string().min(1) });
const anyObj = z.record(z.string(), z.unknown());

export const app = new OpenAPIHono<Env>();

const PREVIEW_ORIGIN_RE = /^https:\/\/eisenhower-planning--[a-z0-9-]+\.web\.app$/;

export function isAllowedCorsOrigin(
  origin: string,
  configured = process.env.ALLOWED_ORIGIN,
): boolean {
  if (!origin) return false;
  if (PREVIEW_ORIGIN_RE.test(origin)) return true;
  return Boolean(configured && origin === configured);
}

app.use(
  '*',
  cors({
    origin: (origin) => (isAllowedCorsOrigin(origin) ? origin : null),
    allowHeaders: ['Authorization', 'Content-Type', 'Idempotency-Key'],
    allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  }),
);

// Bearer API token auth + President plan guard shared by REST and MCP routes.
const requireApiToken: MiddlewareHandler<Env> = async (c, next) => {
  const auth = await verifyBearerApiToken(c.req.header('Authorization'));
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);
  c.set('uid', auth.uid);
  await next();
};

app.use('/v1/tasks', requireApiToken);
app.use('/v1/tasks/*', requireApiToken);
app.use('/v1/goals', requireApiToken);
app.use('/v1/labels', requireApiToken);
app.use('/mcp', requireApiToken);

app.openapi(
  createRoute({
    method: 'get',
    path: '/v1/health',
    responses: {
      200: {
        description: 'OK',
        content: { 'application/json': { schema: z.object({ ok: z.boolean() }) } },
      },
    },
  }),
  (c) => c.json({ ok: true }, 200),
);

// Token management (Firebase ID token auth, President plan required)
app.post('/v1/tokens', async (c) => {
  const auth = await verifyFirebaseIdToken(c.req.header('Authorization'));
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);
  const body = z.object({ name: z.string().trim().min(1).max(60) }).safeParse(await c.req.json());
  if (!body.success) return c.json({ error: 'Invalid token name' }, 400);
  return c.json(await createApiTokenRecord(auth.uid, body.data.name), 201);
});

app.get('/v1/tokens', async (c) => {
  const auth = await verifyFirebaseIdToken(c.req.header('Authorization'));
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);
  return c.json(await listApiTokens(auth.uid));
});

app.delete('/v1/tokens/:id', async (c) => {
  const auth = await verifyFirebaseIdToken(c.req.header('Authorization'));
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);
  const revoked = await revokeApiToken(auth.uid, c.req.param('id'));
  return revoked ? c.json({ ok: true }) : c.json({ error: 'Token not found' }, 404);
});

app.delete('/v1/account', async (c) => {
  const auth = await verifyFirebaseIdToken(c.req.header('Authorization'), { anyPlan: true });
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);
  await deleteAccount(auth.uid);
  return c.json({ ok: true });
});

// REST API routes (OpenAPI documented)
app.openapi(
  createRoute({
    method: 'get',
    path: '/v1/tasks',
    request: {
      query: z.object({ quadrant: z.union([quadrantIdSchema, z.literal('inbox')]).optional() }),
    },
    responses: {
      200: {
        description: 'Open tasks',
        content: { 'application/json': { schema: z.array(anyObj) } },
      },
    },
  }),
  async (c) => c.json(await listTasks(c.get('uid'), c.req.valid('query').quadrant), 200),
);

app.openapi(
  createRoute({
    method: 'get',
    path: '/v1/tasks/completed',
    request: { query: completedTasksQuery },
    responses: {
      200: {
        description: 'Latest completed tasks, newest first (up to 100)',
        content: { 'application/json': { schema: z.array(anyObj) } },
      },
    },
  }),
  async (c) => c.json(await listCompletedTasks(c.get('uid'), c.req.valid('query').since), 200),
);

app.openapi(
  createRoute({
    method: 'post',
    path: '/v1/tasks',
    request: { body: { content: { 'application/json': { schema: createTaskBody } } } },
    responses: {
      201: { description: 'Created task', content: { 'application/json': { schema: anyObj } } },
    },
  }),
  async (c) =>
    c.json(
      await createTask(
        c.get('uid'),
        c.req.valid('json'),
        c.req.header('Idempotency-Key') || undefined,
      ),
      201,
    ),
);

app.openapi(
  createRoute({
    method: 'patch',
    path: '/v1/tasks/{id}',
    request: {
      params: taskIdParam,
      body: { content: { 'application/json': { schema: updateTaskBody } } },
    },
    responses: {
      200: { description: 'Updated task', content: { 'application/json': { schema: anyObj } } },
      404: { description: 'Not found', content: { 'application/json': { schema: errorSchema } } },
    },
  }),
  async (c) => {
    const updated = await updateTask(c.get('uid'), c.req.valid('param').id, c.req.valid('json'));
    return updated ? c.json(updated, 200) : c.json({ error: 'Task not found' }, 404);
  },
);

app.openapi(
  createRoute({
    method: 'delete',
    path: '/v1/tasks/{id}',
    request: { params: taskIdParam },
    responses: {
      200: {
        description: 'Deleted',
        content: { 'application/json': { schema: z.object({ ok: z.boolean() }) } },
      },
      404: { description: 'Not found', content: { 'application/json': { schema: errorSchema } } },
    },
  }),
  async (c) => {
    const ok = await deleteTask(c.get('uid'), c.req.valid('param').id);
    return ok ? c.json({ ok: true }, 200) : c.json({ error: 'Task not found' }, 404);
  },
);

app.openapi(
  createRoute({
    method: 'post',
    path: '/v1/tasks/{id}/complete',
    request: {
      params: taskIdParam,
      body: {
        content: {
          'application/json': { schema: completeTaskBody },
        },
      },
    },
    responses: {
      200: { description: 'Updated task', content: { 'application/json': { schema: anyObj } } },
      404: { description: 'Not found', content: { 'application/json': { schema: errorSchema } } },
    },
  }),
  async (c) => {
    const { completed, localDate } = c.req.valid('json');
    const updated = await completeTask(c.get('uid'), c.req.valid('param').id, completed, localDate);
    return updated ? c.json(updated, 200) : c.json({ error: 'Task not found' }, 404);
  },
);

app.openapi(
  createRoute({
    method: 'get',
    path: '/v1/goals',
    request: { query: z.object({ quarter: quarterKeySchema.optional() }) },
    responses: {
      200: { description: 'Goals', content: { 'application/json': { schema: z.array(anyObj) } } },
    },
  }),
  async (c) => c.json(await listGoals(c.get('uid'), c.req.valid('query').quarter), 200),
);

app.openapi(
  createRoute({
    method: 'get',
    path: '/v1/labels',
    responses: {
      200: { description: 'Labels', content: { 'application/json': { schema: z.array(anyObj) } } },
    },
  }),
  async (c) => c.json(await listLabels(c.get('uid')), 200),
);

app.all('/mcp', async (c) => createUserMcpHandler(c.get('uid'))(c.req.raw));

app.get('/v1/calendar/external', async (c) => {
  const auth = await verifyFirebaseIdToken(c.req.header('Authorization'));
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);
  const from = c.req.query('from') ?? new Date().toISOString();
  const to = c.req.query('to') ?? new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString();
  const result = await loadExternalEvents(auth.uid, from, to);
  c.header('Cache-Control', 'private, max-age=300');
  return c.json(result, 200);
});

app.post('/v1/calendar/feed-link', async (c) => {
  const auth = await verifyFirebaseIdToken(c.req.header('Authorization'));
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);
  const url = await createOrRotateFeedLink(auth.uid, new URL(c.req.url).origin);
  return c.json({ url }, 201);
});

app.get('/v1/calendar/feed-link', async (c) => {
  const auth = await verifyFirebaseIdToken(c.req.header('Authorization'));
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);
  return c.json({ exists: await hasFeedLink(auth.uid) });
});

app.get('/v1/calendar/feed/:file', async (c) => {
  const file = c.req.param('file');
  if (!file.endsWith('.ics')) return c.json({ error: 'Not found' }, 404);
  const ics = await getFeedIcsForToken(file.slice(0, -4));
  if (!ics) return c.json({ error: 'Not found' }, 404);
  return c.body(ics, 200, {
    'Content-Type': 'text/calendar; charset=utf-8',
    'Cache-Control': 'max-age=900',
  });
});

app.post('/v1/cron/reminders', async (c) => {
  const expected = process.env.CRON_SECRET;
  if (!expected) return c.json({ error: 'CRON_SECRET is not configured' }, 503);
  if (!verifyCronSecret(c.req.header('x-cron-secret'), expected)) {
    return c.json({ error: 'Unauthorized' }, 401);
  }
  const result = await sendDueReminders();
  return c.json({ ok: true, ...result }, 200);
});

app.doc('/openapi.json', {
  openapi: '3.1.0',
  info: { title: 'Eisenhower API', version: '1.0.0' },
});
app.get('/docs', Scalar({ url: '/openapi.json' }));
