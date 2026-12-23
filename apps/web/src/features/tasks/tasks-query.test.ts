import { Timestamp } from 'firebase/firestore';
import { describe, expect, it } from 'vitest';
import {
  buildTaskCreateDoc,
  buildTaskUpdateDoc,
  parseTaskDoc,
  sortTasksByRank,
  tasksQueryKey,
} from './tasks-query';

describe('tasks-query helpers', () => {
  it('builds a scoped TanStack Query key per uid', () => {
    expect(tasksQueryKey('alice')).toEqual(['tasks', 'alice']);
  });

  it('parses a Firestore task document and converts Timestamps to Dates', () => {
    const now = new Date('2026-12-18T12:00:00Z');
    const task = parseTaskDoc('t1', {
      title: 'Review PR',
      quadrant: 'doFirst',
      rank: 'a1',
      boardRank: 'a1',
      statusId: null,
      labelIds: ['l1'],
      goalId: null,
      description: 'Check rules',
      dueDate: '2026-12-20',
      delegatedTo: { email: 'bob@example.com', at: Timestamp.fromDate(now) },
      completedAt: null,
      createdAt: Timestamp.fromDate(now),
      updatedAt: Timestamp.fromDate(now),
      source: 'app',
    });

    expect(task).not.toBeNull();
    expect(task?.createdAt).toEqual(now);
    expect(task?.delegatedTo).toEqual({ email: 'bob@example.com', at: now });
  });

  it('keeps a task whose stored date does not exist, without the date', () => {
    const task = parseTaskDoc('t1', { title: 'Pay rent', rank: 'a0', dueDate: '2026-02-30' });
    expect(task).toMatchObject({ title: 'Pay rent', dueDate: null });
  });

  it('returns null for malformed Firestore documents', () => {
    expect(parseTaskDoc('bad', { title: '', rank: 'a0' })).toBeNull();
  });

  it('sorts tasks lexicographically by rank', () => {
    const base = {
      quadrant: 'doFirst' as const,
      boardRank: 'a0',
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
      source: 'app' as const,
    };
    const sorted = sortTasksByRank([
      { ...base, id: '2', title: 'Second', rank: 'b0' },
      { ...base, id: '1', title: 'First', rank: 'a0' },
      { ...base, id: '3', title: 'Middle', rank: 'a5' },
    ]);
    expect(sorted.map((t) => t.id)).toEqual(['1', '3', '2']);
  });

  it('builds validated Firestore create and update payloads', () => {
    const created = buildTaskCreateDoc({ title: 'Ship step 1.2' });
    expect(created.title).toBe('Ship step 1.2');
    expect(created.quadrant).toBe('doFirst');
    expect(created.completedAt).toBeNull();
    expect(created.createdAt).toBeDefined();
    expect(created.updatedAt).toBeDefined();

    const updated = buildTaskUpdateDoc({ title: 'Renamed', completedAt: null });
    expect(updated.title).toBe('Renamed');
    expect(updated.completedAt).toBeNull();
    expect(updated.updatedAt).toBeDefined();
  });

  it('builds a valid restore payload preserving the old rank', () => {
    const restored = buildTaskCreateDoc({
      title: 'Restored task',
      quadrant: 'doFirst',
      rank: 'Zr',
      boardRank: 'Zr',
      source: 'app',
    });
    expect(restored.rank).toBe('Zr');
    expect(restored.completedAt).toBeNull();
    expect(restored.source).toBe('app');
    expect(restored.createdAt).toBeDefined();
    expect(restored.updatedAt).toBeDefined();
  });
});
