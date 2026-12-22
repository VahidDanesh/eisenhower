import { compareRanks, type Task } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { computeTaskMove } from './dnd';
import { groupTasksByQuadrant } from './quadrants';

function makeTask(id: string, quadrant: Task['quadrant'], rank: string): Task {
  return {
    id,
    title: id,
    quadrant,
    rank,
    boardRank: rank,
    statusId: null,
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

describe('computeTaskMove', () => {
  const baseTasks = [
    makeTask('a', 'doFirst', 'a0'),
    makeTask('b', 'doFirst', 'a1'),
    makeTask('c', 'doFirst', 'a2'),
    makeTask('d', 'schedule', 'a0'),
  ];

  it('returns null when dropped on self or unknown target', () => {
    expect(computeTaskMove(baseTasks, 'a', 'a')).toEqual([]);
    expect(computeTaskMove(baseTasks, 'missing', 'b')).toEqual([]);
    expect(computeTaskMove(baseTasks, 'a', 'missing')).toEqual([]);
  });

  it('reorders a task down within the same quadrant', () => {
    const [move] = computeTaskMove(baseTasks, 'a', 'b');
    expect(move.quadrant).toBe('doFirst');
    expect(compareRanks(move.rank, 'a1')).toBeGreaterThan(0);
    expect(compareRanks(move.rank, 'a2')).toBeLessThan(0);
  });

  it('reorders a task up within the same quadrant', () => {
    const [move] = computeTaskMove(baseTasks, 'c', 'a');
    expect(move.quadrant).toBe('doFirst');
    expect(compareRanks(move.rank, 'a0')).toBeLessThan(0);
  });

  it('moves a task across quadrants onto another card', () => {
    const [move] = computeTaskMove(baseTasks, 'b', 'd');
    expect(move.taskId).toBe('b');
    expect(move.quadrant).toBe('schedule');
    expect(compareRanks(move.rank, 'a0')).toBeLessThan(0);
  });

  it('moves a task into an empty quadrant column', () => {
    const [move] = computeTaskMove(baseTasks, 'a', 'delegate');
    expect(move.taskId).toBe('a');
    expect(move.quadrant).toBe('delegate');
    expect(typeof move.rank).toBe('string');
    expect(move.rank.length).toBeGreaterThan(0);
  });

  it('inserts at the top when dropped onto a non-empty column container', () => {
    const [move] = computeTaskMove(baseTasks, 'a', 'schedule');
    expect(move.quadrant).toBe('schedule');
    expect(compareRanks(move.rank, 'a0')).toBeLessThan(0);
  });

  it.each([
    ['c', 'b', ['a', 'c', 'b', 'd']],
    ['a', 'b', ['b', 'a', 'c', 'd']],
    ['a', 'd', ['b', 'c', 'd', 'a']],
  ])('drops %s where %s is when cards share a rank', (activeId, overId, expected) => {
    const equal = ['a', 'b', 'c'].map((id) => makeTask(id, 'doFirst', 'a0'));
    const all = [...equal, makeTask('d', 'doFirst', 'a1')];
    const moves = new Map(computeTaskMove(all, activeId, overId).map((m) => [m.taskId, m]));
    const moved = all.map((t) => ({ ...t, ...moves.get(t.id) }));
    expect(groupTasksByQuadrant(moved).doFirst.map((t) => t.id)).toEqual(expected);
  });
});
