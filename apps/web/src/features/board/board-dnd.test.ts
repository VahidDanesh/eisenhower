import type { Task, TaskStatus } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { INBOX_COLUMN_ID, computeBoardMove } from './board-dnd';

const statuses: TaskStatus[] = [
  { id: 'todo', name: 'To do', color: '#475569', rank: 'a0', kind: 'todo' },
  { id: 'doing', name: 'Doing', color: '#0f766e', rank: 'a1', kind: 'doing' },
  { id: 'done', name: 'Done', color: '#15803d', rank: 'a2', kind: 'done' },
];

function makeTask(id: string, statusId: string | null, boardRank: string): Task {
  return {
    id,
    title: id,
    quadrant: 'doFirst',
    rank: boardRank,
    boardRank,
    statusId,
    labelIds: [],
    goalId: null,
    description: '',
    dueDate: null,
    today: null,
    steps: [],
    remindAt: null,
    remindedAt: null,
    delegatedTo: null,
    completedAt: null,
    createdAt: null,
    updatedAt: null,
    source: 'app',
  };
}

describe('computeBoardMove', () => {
  const tasks = [makeTask('t1', null, 'a0'), makeTask('t2', 'doing', 'a0')];

  it('moves a task from inbox to a done column and flags completion', () => {
    const move = computeBoardMove(tasks, statuses, 't1', 'done');
    expect(move?.statusId).toBe('done');
    expect(move?.shouldComplete).toBe(true);
  });

  it('moves a task back to inbox column', () => {
    const move = computeBoardMove(tasks, statuses, 't2', INBOX_COLUMN_ID);
    expect(move?.statusId).toBeNull();
    expect(move?.shouldComplete).toBeNull();
  });
});
