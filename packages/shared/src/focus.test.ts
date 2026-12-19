import { describe, expect, it } from 'vitest';
import { focusSessionSchema, formatCountdown, todayDateKey } from './focus';

describe('focus helpers', () => {
  it('formats countdown seconds cleanly', () => {
    expect(formatCountdown(0)).toBe('00:00');
    expect(formatCountdown(65)).toBe('01:05');
    expect(formatCountdown(1500)).toBe('25:00');
    expect(formatCountdown(3661)).toBe('1:01:01');
    expect(formatCountdown(-5)).toBe('00:00');
  });

  it('formats local date keys as YYYY-MM-DD', () => {
    expect(todayDateKey(new Date(2026, 11, 5))).toBe('2026-12-05');
  });

  it('validates focus sessions strictly', () => {
    expect(
      focusSessionSchema.safeParse({
        taskId: 't1',
        startedAt: new Date(),
        plannedSec: 1500,
        actualSec: 600,
        finished: true,
      }).success,
    ).toBe(true);
    expect(
      focusSessionSchema.safeParse({
        taskId: 't1',
        startedAt: new Date(),
        plannedSec: 0,
        actualSec: -1,
        finished: false,
      }).success,
    ).toBe(false);
  });
});
