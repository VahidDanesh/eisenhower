import type { Task } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { tasksToCalendarEvents } from './calendar-events';

const base: Omit<Task, 'id' | 'title' | 'dueDate' | 'quadrant'> = {
  rank: 'a0',
  boardRank: 'a0',
  statusId: null,
  labelIds: [],
  goalId: null,
  description: '',
  today: null,
  steps: [],
  remindAt: null,
  remindedAt: null,
  delegatedTo: null,
  completedAt: null,
  createdAt: null,
  updatedAt: null,
  source: 'app',
};

describe('tasksToCalendarEvents', () => {
  it('maps only tasks with dueDate into all-day events colored by quadrant', () => {
    const events = tasksToCalendarEvents([
      { ...base, id: 't1', title: 'Due task', dueDate: '2026-12-20', quadrant: 'schedule' },
      { ...base, id: 't2', title: 'No date', dueDate: null, quadrant: 'doFirst' },
      { ...base, id: 't3', title: 'Inbox due', dueDate: '2026-12-21', quadrant: null },
    ]);
    expect(events).toHaveLength(2);
    expect(events[0].id).toBe('t1');
    expect(events[0].calendarId).toBe('schedule');
    expect(events[0].start.toString()).toBe('2026-12-20');
    expect(events[1].calendarId).toBe('inbox');
  });
});
