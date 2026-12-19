import { describe, expect, it } from 'vitest';
import { parseQuickAdd } from './quick-add';

describe('parseQuickAdd', () => {
  // Wednesday, 2026-12-16
  const ref = new Date(2026, 11, 16, 12, 0, 0);

  it('parses "Call Anna fri #work !2" into title, dueDate, label, and quadrant', () => {
    expect(parseQuickAdd('Call Anna fri #work !2', ref)).toEqual({
      title: 'Call Anna',
      dueDate: '2026-12-18',
      labelIds: ['work'],
      quadrant: 'schedule',
    });
  });

  it('returns inbox quadrant and null dueDate when no tokens are present', () => {
    expect(parseQuickAdd('Buy coffee beans', ref)).toEqual({
      title: 'Buy coffee beans',
      dueDate: null,
      labelIds: [],
      quadrant: null,
    });
  });

  it('deduplicates labels and parses "tomorrow"', () => {
    expect(parseQuickAdd('Send invoice tomorrow #finance #Finance !1', ref)).toEqual({
      title: 'Send invoice',
      dueDate: '2026-12-17',
      labelIds: ['finance'],
      quadrant: 'doFirst',
    });
  });
});
