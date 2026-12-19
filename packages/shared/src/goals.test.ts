import { describe, expect, it } from 'vitest';
import { goalProgress, quarterKeyFromYearMonth, quarterKeySchema } from './goals';

describe('goals helpers', () => {
  it('computes quarter keys from year and month', () => {
    expect(quarterKeyFromYearMonth(2026, 1)).toBe('2026-Q1');
    expect(quarterKeyFromYearMonth(2026, 4)).toBe('2026-Q2');
    expect(quarterKeyFromYearMonth(2026, 9)).toBe('2026-Q3');
    expect(quarterKeyFromYearMonth(2026, 12)).toBe('2026-Q4');
    expect(quarterKeySchema.safeParse('2026-Q4').success).toBe(true);
    expect(quarterKeySchema.safeParse('2026-Q5').success).toBe(false);
  });

  it('calculates progress from linked tasks', () => {
    const tasks = [
      { goalId: 'g1', completedAt: new Date() },
      { goalId: 'g1', completedAt: null },
      { goalId: 'g2', completedAt: new Date() },
    ];
    expect(goalProgress('g1', tasks)).toEqual({ done: 1, total: 2, percent: 50 });
    expect(goalProgress('empty', tasks)).toEqual({ done: 0, total: 0, percent: 0 });
  });
});
