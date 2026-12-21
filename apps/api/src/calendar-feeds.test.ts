import { describe, expect, it } from 'vitest';
import { buildTasksIcs, normalizeAllowedFeedUrl, parseIcsEvents } from './calendar-feeds';

describe('calendar-feeds', () => {
  it('allowlists only Google and Outlook HTTPS hosts and converts webcal://', () => {
    expect(
      normalizeAllowedFeedUrl('webcal://calendar.google.com/calendar/ical/abc/basic.ics'),
    ).toBe('https://calendar.google.com/calendar/ical/abc/basic.ics');
    expect(normalizeAllowedFeedUrl('https://outlook.office365.com/owa/cal.ics')).toBe(
      'https://outlook.office365.com/owa/cal.ics',
    );
    expect(normalizeAllowedFeedUrl('http://calendar.google.com/insecure.ics')).toBeNull();
    expect(normalizeAllowedFeedUrl('https://evil.example.com/feed.ics')).toBeNull();
    expect(normalizeAllowedFeedUrl('https://169.254.169.254/latest/meta-data')).toBeNull();
    expect(normalizeAllowedFeedUrl('https://user:pass@calendar.google.com/a.ics')).toBeNull();
  });

  it('expands repeating RRULE events into the requested date range', () => {
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'BEGIN:VEVENT',
      'UID:standup-1',
      'DTSTART:20261201T090000Z',
      'DTEND:20261201T093000Z',
      'RRULE:FREQ=DAILY;COUNT=10',
      'SUMMARY:Daily standup',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const events = parseIcsEvents(
      ics,
      '2026-12-03T00:00:00Z',
      '2026-12-05T23:59:59Z',
      'calendar.google.com',
    );
    expect(events).toHaveLength(3);
    expect(events[0].title).toBe('Daily standup');
    expect(events[0].start).toBe('2026-12-03T09:00:00.000Z');
    expect(events[2].start).toBe('2026-12-05T09:00:00.000Z');
  });

  it('omits completed tasks and dateless tasks from exported ICS feed', () => {
    const output = buildTasksIcs([
      { id: 't1', title: 'Open dated task', dueDate: '2026-12-22', completedAt: null },
      { id: 't2', title: 'Done task', dueDate: '2026-12-22', completedAt: new Date() },
      { id: 't3', title: 'No due date', dueDate: null, completedAt: null },
    ]);
    expect(output).toContain('UID:t1@eisenhower');
    expect(output).toContain('SUMMARY:Open dated task');
    expect(output).toContain('https://eisenhower-planning.web.app/now?task=t1');
    expect(output).not.toContain('Done task');
    expect(output).not.toContain('No due date');
  });
});
