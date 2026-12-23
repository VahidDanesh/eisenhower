import type { Task, TaskStatus } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { INBOX_COLUMN_ID, computeBoardMove, groupTasksByStatus } from './board-dnd';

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
    // The old status stays, so reopening the task takes it out of Done.
    expect(move).not.toHaveProperty('statusId');
    expect(move?.shouldComplete).toBe(true);
  });

  it('reorders finished cards without completing them again, and reopens them elsewhere', () => {
    const done = ['d1', 'd2'].map((id, i) => ({
      ...makeTask(id, 'done', `a${i}`),
      completedAt: new Date('2026-12-15T12:00:00Z'),
    }));
    expect(computeBoardMove(done, statuses, 'd2', 'd1')?.shouldComplete).toBeNull();
    expect(computeBoardMove(done, statuses, 'd2', 'doing')).toMatchObject({
      statusId: 'doing',
      shouldComplete: false,
    });
  });

  it('moves a task back to inbox column', () => {
    const move = computeBoardMove(tasks, statuses, 't2', INBOX_COLUMN_ID);
    expect(move?.statusId).toBeNull();
    expect(move?.shouldComplete).toBeNull();
  });

  it.each([
    ['t3', 't2', ['t1', 't3', 't2', 't4']],
    ['t1', 't2', ['t2', 't1', 't3', 't4']],
    ['t1', 't4', ['t2', 't3', 't4', 't1']],
  ])('drops %s where %s is when cards share a boardRank', (activeId, overId, expected) => {
    const equal = ['t1', 't2', 't3'].map((id) => makeTask(id, 'todo', 'a0'));
    const all = [...equal, makeTask('t4', 'todo', 'a1')];
    const ranks = new Map(
      computeBoardMove(all, statuses, activeId, overId)!.ranks.map((r) => [r.taskId, r.rank]),
    );
    const moved = all.map((t) => ({ ...t, boardRank: ranks.get(t.id) ?? t.boardRank }));
    expect(groupTasksByStatus(moved, statuses).todo.map((t) => t.id)).toEqual(expected);
  });
});
