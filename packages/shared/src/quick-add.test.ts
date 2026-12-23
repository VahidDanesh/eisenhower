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

  it.each([
    // Times stay, because a task only stores a day.
    ['Call dentist tomorrow at 3pm', 'Call dentist at 3pm', '2026-12-17'],
    ['Standup next friday 9:30', 'Standup 9:30', '2026-12-25'],
    ['Dinner tonight', 'Dinner tonight', '2026-12-16'],
    // Words and amounts are not dates.
    ['Call dentist at 3pm', 'Call dentist at 3pm', null],
    ['Buy sun cream', 'Buy sun cream', null],
    ['Read 5 min', 'Read 5 min', null],
    ['Plan for 3 days', 'Plan for 3 days', null],
    ['Fix 10/12 slides', 'Fix 10/12 slides', null],
    ['March through report', 'March through report', null],
    ['Gym mon-fri', 'Gym mon-fri', null],
    // Clear dates still work.
    ['Call Anna sun', 'Call Anna', '2026-12-20'],
    ['Pay rent in 3 days', 'Pay rent', '2026-12-19'],
    ['Buy sun cream tomorrow', 'Buy sun cream', '2026-12-17'],
    ['Pay rent 25/12', 'Pay rent', '2026-12-25'],
  ])('reads %j as %j due %j', (input, title, dueDate) => {
    expect(parseQuickAdd(input, ref)).toMatchObject({ title, dueDate });
  });

  it('keeps dates and tags in the title when only the quadrant can be saved', () => {
    expect(parseQuickAdd('Pay rent friday #home !1', ref, true)).toEqual({
      title: 'Pay rent friday #home',
      dueDate: null,
      labelIds: [],
      quadrant: 'doFirst',
    });
  });
});
