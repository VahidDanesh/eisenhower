import type { Task } from '@app/shared';
import type { CalendarEventExternal } from '@schedule-x/calendar';
import { Temporal } from 'temporal-polyfill';

export interface ExternalEventDto {
  id: string;
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  source: string;
}

export const EXTERNAL_EVENT_PREFIX = 'ext_';

function toSxTime(raw: string, allDay: boolean) {
  if (allDay) return Temporal.PlainDate.from(raw.slice(0, 10));
  return Temporal.Instant.from(raw).toZonedDateTimeISO(Temporal.Now.timeZoneId());
}

export function mapExternalEvents(raw: ExternalEventDto[]): {
  events: CalendarEventExternal[];
  byId: Map<string, ExternalEventDto>;
  failed: boolean;
} {
  const events: CalendarEventExternal[] = [];
  const byId = new Map<string, ExternalEventDto>();
  let failed = false;
  raw.forEach((ev, index) => {
    try {
      const safeId = `${EXTERNAL_EVENT_PREFIX}${index}`;
      const start = toSxTime(ev.start, ev.allDay);
      let end = toSxTime(ev.end, ev.allDay);
      if (
        ev.allDay &&
        start instanceof Temporal.PlainDate &&
        end instanceof Temporal.PlainDate &&
        Temporal.PlainDate.compare(end, start) > 0
      ) {
        end = end.subtract({ days: 1 });
      }
      events.push({
        id: safeId,
        title: ev.title,
        start,
        end,
        calendarId: 'external',
        _options: { disableDND: true, disableResize: true },
      });
      byId.set(safeId, ev);
    } catch {
      failed = true;
    }
  });
  return { events, byId, failed };
}

export function tasksToCalendarEvents(tasks: Task[]): CalendarEventExternal[] {
  return tasks
    .filter((task): task is Task & { dueDate: string } => Boolean(task.dueDate))
    .map((task) => {
      const date = Temporal.PlainDate.from(task.dueDate);
      return {
        id: task.id,
        title: task.title,
        start: date,
        end: date,
        calendarId: task.quadrant ?? 'inbox',
      };
    });
}

export function eventStartToPlainDate(start: Temporal.PlainDate | Temporal.ZonedDateTime): string {
  return start instanceof Temporal.PlainDate ? start.toString() : start.toPlainDate().toString();
}
