import { QueryClient } from '@tanstack/react-query';
import { Timestamp } from 'firebase/firestore';
import { describe, expect, it } from 'vitest';
import { goalTotalCountKey, nextGoalRank, parseGoalDoc } from './use-goals';
import { bumpCount } from '@/features/tasks/use-task-mutations';

describe('goals helpers', () => {
  it('updates cached goal total count live without waiting for reload', () => {
    const qc = new QueryClient();
    const key = goalTotalCountKey('u1', 'g1');
    // Never loaded: a guess here would hide the real number.
    bumpCount(qc, key, 1);
    expect(qc.getQueryData(key)).toBeUndefined();
    qc.setQueryData(key, 1);
    bumpCount(qc, key, 1);
    expect(qc.getQueryData(key)).toBe(2);
    bumpCount(qc, key, -3);
    expect(qc.getQueryData(key)).toBe(0);
  });
  it('keeps a goal document when server timestamps are pending (null)', () => {
    const parsed = parseGoalDoc('g1', {
      title: 'Launch beta',
      description: '',
      quarter: '2026-Q4',
      rank: 'a0',
      statusId: null,
      labelIds: [],
      dueDate: null,
      completedAt: null,
      createdAt: null,
      updatedAt: null,
    });
    expect(parsed).not.toBeNull();
    expect(parsed?.title).toBe('Launch beta');
    expect(parsed?.createdAt).toBeNull();
  });

  it('places new goals on top with a strictly smaller rank', () => {
    const first = nextGoalRank([]);
    const now = Timestamp.now().toDate();
    const second = nextGoalRank([
      {
        id: 'g1',
        title: 'Existing',
        description: '',
        quarter: '2026-Q4',
        rank: first,
        statusId: null,
        labelIds: [],
        dueDate: null,
        completedAt: null,
        createdAt: now,
        updatedAt: now,
      },
    ]);
    expect(second < first).toBe(true);
  });
});
