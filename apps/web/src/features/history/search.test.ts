import type { Task } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { fuzzySearchTasks } from './search';

function makeTask(id: string, title: string, labelIds: string[] = []): Task {
  return {
    id,
    title,
    quadrant: 'doFirst',
    rank: 'a0',
    boardRank: 'a0',
    statusId: null,
    labelIds,
    goalId: null,
    description: '',
    dueDate: null,
    today: null,
    steps: [],
    remindAt: null,
    remindedAt: null,
    delegatedTo: null,
    completedAt: new Date('2026-12-18T12:00:00Z'),
    createdAt: null,
    updatedAt: null,
    source: 'app',
  };
}

describe('fuzzySearchTasks', () => {
  const tasks = [
    makeTask('1', 'Prepare quarterly budget', ['finance']),
    makeTask('2', 'Call dentist appointment', ['health']),
    makeTask('3', 'Buy groceries', ['errands']),
  ];

  it('finds tasks despite typos', () => {
    const result = fuzzySearchTasks(tasks, 'budgt');
    expect(result.map((t) => t.id)).toContain('1');
  });

  it('matches labels and returns all tasks on empty query', () => {
    expect(fuzzySearchTasks(tasks, 'health').map((t) => t.id)).toEqual(['2']);
    expect(fuzzySearchTasks(tasks, '')).toHaveLength(3);
  });
});
