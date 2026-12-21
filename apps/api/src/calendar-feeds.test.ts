import { describe, expect, it } from 'vitest';
import { isAllowedCorsOrigin } from './app';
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

  it('replaces moved recurring occurrences using RECURRENCE-ID overrides', () => {
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'BEGIN:VEVENT',
      'UID:series-1',
      'DTSTART:20261201T090000Z',
      'DTEND:20261201T093000Z',
      'RRULE:FREQ=DAILY;COUNT=3',
      'SUMMARY:Standup',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:series-1',
      'RECURRENCE-ID:20261202T090000Z',
      'DTSTART:20261202T140000Z',
      'DTEND:20261202T143000Z',
      'SUMMARY:Standup (moved)',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const events = parseIcsEvents(
      ics,
      '2026-12-01T00:00:00Z',
      '2026-12-04T00:00:00Z',
      'calendar.google.com',
    );
    expect(events).toHaveLength(3);
    const dec2 = events.filter((e) => e.start.startsWith('2026-12-02'));
    expect(dec2).toHaveLength(1);
    expect(dec2[0].start).toBe('2026-12-02T14:00:00.000Z');
    expect(dec2[0].title).toBe('Standup (moved)');
  });

  it('caps total recurrence iterations for old high-frequency rules', () => {
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'BEGIN:VEVENT',
      'UID:old-daily',
      'DTSTART:20000101T090000Z',
      'DTEND:20000101T093000Z',
      'RRULE:FREQ=DAILY',
      'SUMMARY:Ancient daily',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');
    const events = parseIcsEvents(
      ics,
      '2026-12-01T00:00:00Z',
      '2026-12-05T00:00:00Z',
      'calendar.google.com',
    );
    expect(events).toHaveLength(0);
  });

  it('allows only configured origin and exact Firebase preview origins for CORS', () => {
    const prod = 'https://eisenhower-planning.web.app';
    expect(isAllowedCorsOrigin(prod, prod)).toBe(true);
    expect(isAllowedCorsOrigin('https://eisenhower-planning--batch-l-abc123.web.app', prod)).toBe(
      true,
    );
    expect(isAllowedCorsOrigin('https://evil.web.app', prod)).toBe(false);
    expect(isAllowedCorsOrigin('https://eisenhower-planning--x.web.app.evil.com', prod)).toBe(
      false,
    );
  });

  it('converts exclusive all-day DTEND to inclusive end date without going before start', () => {
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'BEGIN:VEVENT',
      'UID:xmas-eve@google.com',
      'DTSTART;VALUE=DATE:20261224',
      'DTEND;VALUE=DATE:20261225',
      'SUMMARY:Christmas Eve',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:nye@google.com',
      'DTSTART;VALUE=DATE:20261231',
      'DTEND;VALUE=DATE:20270101',
      'SUMMARY:New Year Eve',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:two-day@google.com',
      'DTSTART;VALUE=DATE:20261220',
      'DTEND;VALUE=DATE:20261222',
      'SUMMARY:Two-day',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:same-day@google.com',
      'DTSTART;VALUE=DATE:20261225',
      'DTEND;VALUE=DATE:20261225',
      'SUMMARY:Zero-span',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');
    const events = parseIcsEvents(
      ics,
      '2026-12-01T00:00:00Z',
      '2027-01-05T00:00:00Z',
      'calendar.google.com',
    );
    const byTitle = new Map(events.map((e) => [e.title, e]));
    expect(byTitle.get('Christmas Eve')?.start).toBe('2026-12-24');
    expect(byTitle.get('Christmas Eve')?.end).toBe('2026-12-24');
    expect(byTitle.get('New Year Eve')?.start).toBe('2026-12-31');
    expect(byTitle.get('New Year Eve')?.end).toBe('2026-12-31');
    expect(byTitle.get('Two-day')?.start).toBe('2026-12-20');
    expect(byTitle.get('Two-day')?.end).toBe('2026-12-21');
    expect(byTitle.get('Zero-span')?.start).toBe('2026-12-25');
    expect(byTitle.get('Zero-span')?.end).toBe('2026-12-25');
  });
});
