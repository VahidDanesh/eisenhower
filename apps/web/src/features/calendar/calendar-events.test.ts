import 'temporal-polyfill/global';
import type { Task } from '@app/shared';
import { createCalendar, createViewMonthGrid } from '@schedule-x/calendar';
import { createEventsServicePlugin } from '@schedule-x/events-service';
import { describe, expect, it } from 'vitest';
import { mapExternalEvents, tasksToCalendarEvents } from './calendar-events';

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

describe('mapExternalEvents', () => {
  it('assigns safe Schedule-X ids and keeps lookup map for UIDs with @, ., and :', () => {
    const raw = [
      {
        id: '20270101_g38v3nhu22i6koaidmjqg665n4@google.com:20270101',
        title: "New Year's Day",
        start: '2027-01-01',
        end: '2027-01-01',
        allDay: true,
        source: 'calendar.google.com',
      },
    ];
    const mapped = mapExternalEvents(raw);
    expect(mapped.failed).toBe(false);
    expect(mapped.events).toHaveLength(1);
    expect(mapped.events[0].id).toBe('ext_0');
    expect(mapped.byId.get('ext_0')).toEqual(raw[0]);

    const eventsService = createEventsServicePlugin();
    expect(() =>
      createCalendar({
        views: [createViewMonthGrid()],
        events: [],
        plugins: [eventsService],
      }),
    ).not.toThrow();
    expect(() => eventsService.set(mapped.events)).not.toThrow();
    expect(eventsService.getAll()).toHaveLength(1);
  });

  it('skips malformed external events and flags failed without throwing', () => {
    const mapped = mapExternalEvents([
      {
        id: 'bad@google.com:1',
        title: 'Broken',
        start: 'not-a-date',
        end: 'not-a-date',
        allDay: false,
        source: 'calendar.google.com',
      },
      {
        id: 'ok@outlook.live.com:2',
        title: 'Valid',
        start: '2026-12-25',
        end: '2026-12-25',
        allDay: true,
        source: 'outlook.live.com',
      },
    ]);
    expect(mapped.failed).toBe(true);
    expect(mapped.events).toHaveLength(1);
    expect(mapped.events[0].id).toBe('ext_1');
    expect(mapped.byId.get('ext_1')?.title).toBe('Valid');
  });

  it('subtracts one day from exclusive all-day DTEND without going before start', () => {
    const mapped = mapExternalEvents([
      {
        id: 'xmas@google.com',
        title: 'Christmas Day',
        start: '2026-12-25',
        end: '2026-12-26',
        allDay: true,
        source: 'calendar.google.com',
      },
      {
        id: 'same@google.com',
        title: 'Same day',
        start: '2026-12-25',
        end: '2026-12-25',
        allDay: true,
        source: 'calendar.google.com',
      },
      {
        id: 'span@google.com',
        title: 'Two-day event',
        start: '2026-12-24',
        end: '2026-12-26',
        allDay: true,
        source: 'calendar.google.com',
      },
    ]);
    expect(mapped.events[0].start.toString()).toBe('2026-12-25');
    expect(mapped.events[0].end.toString()).toBe('2026-12-25');
    expect(mapped.events[1].start.toString()).toBe('2026-12-25');
    expect(mapped.events[1].end.toString()).toBe('2026-12-25');
    expect(mapped.events[2].start.toString()).toBe('2026-12-24');
    expect(mapped.events[2].end.toString()).toBe('2026-12-25');
  });
});
