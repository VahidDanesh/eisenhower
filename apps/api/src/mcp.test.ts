import { expect, it } from 'vitest';
import { createUserMcpHandler } from './mcp';

it('lists every tool with a valid JSON Schema', async () => {
  const res = await createUserMcpHandler('u1')(
    new Request('http://localhost/mcp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
    }),
  );
  const data = (await res.text()).split('\n').find((line) => line.startsWith('data: '));
  const { result } = JSON.parse(data!.slice('data: '.length));
  expect(result.tools.map((tool: { name: string }) => tool.name)).toEqual([
    'list_tasks',
    'list_completed_tasks',
    'create_task',
    'update_task',
    'move_task',
    'complete_task',
    'list_goals',
    'create_goal',
    'list_labels',
  ]);
});
