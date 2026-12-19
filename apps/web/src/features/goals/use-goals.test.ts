import { Timestamp } from 'firebase/firestore';
import { describe, expect, it } from 'vitest';
import { nextGoalRank, parseGoalDoc } from './use-goals';

describe('goals helpers', () => {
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
