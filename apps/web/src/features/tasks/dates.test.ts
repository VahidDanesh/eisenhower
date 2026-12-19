import { describe, expect, it } from 'vitest';
import { dateToPlainDate, isOverdue, plainDateToDate } from './dates';

describe('PlainDate helpers', () => {
  it('detects overdue dates relative to today', () => {
    expect(isOverdue('2026-12-17', '2026-12-18')).toBe(true);
    expect(isOverdue('2026-12-18', '2026-12-18')).toBe(false);
    expect(isOverdue('2026-12-19', '2026-12-18')).toBe(false);
    expect(isOverdue(null, '2026-12-18')).toBe(false);
  });

  it('round-trips Date <-> PlainDate string', () => {
    const value = '2026-07-04';
    expect(dateToPlainDate(plainDateToDate(value))).toBe(value);
  });
});
