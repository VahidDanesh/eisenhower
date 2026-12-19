import { describe, expect, it } from 'vitest';
import {
  createTaskInputSchema,
  moveTaskInputSchema,
  plainDateSchema,
  TASK_TITLE_MAX_LENGTH,
  updateTaskInputSchema,
} from './tasks';

describe('task schemas', () => {
  it('fills defaults when creating a task with only a title', () => {
    const parsed = createTaskInputSchema.parse({ title: '  Write tests  ' });
    expect(parsed).toEqual({
      title: 'Write tests',
      quadrant: 'doFirst',
      rank: 'a0',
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
      source: 'app',
    });
  });

  it('rejects empty, oversized, and unknown fields', () => {
    expect(createTaskInputSchema.safeParse({ title: '   ' }).success).toBe(false);
    expect(
      createTaskInputSchema.safeParse({ title: 'x'.repeat(TASK_TITLE_MAX_LENGTH + 1) }).success,
    ).toBe(false);
    expect(createTaskInputSchema.safeParse({ title: 'Valid', extra: true }).success).toBe(false);
    expect(updateTaskInputSchema.safeParse({ title: 'Valid', createdAt: new Date() }).success).toBe(
      false,
    );
  });

  it('validates plain dates and move payloads', () => {
    expect(plainDateSchema.safeParse('2026-12-18').success).toBe(true);
    expect(plainDateSchema.safeParse('2026-12-18T00:00:00Z').success).toBe(false);
    expect(
      moveTaskInputSchema.safeParse({ taskId: 't1', quadrant: 'schedule', rank: 'a1' }).success,
    ).toBe(true);
    expect(
      moveTaskInputSchema.safeParse({ taskId: 't1', quadrant: null, rank: 'a0' }).success,
    ).toBe(true);
    expect(
      moveTaskInputSchema.safeParse({ taskId: 't1', quadrant: 'invalid', rank: 'a0' }).success,
    ).toBe(false);
  });
});
