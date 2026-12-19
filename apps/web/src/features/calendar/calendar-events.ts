import type { Task } from '@app/shared';
import type { CalendarEventExternal } from '@schedule-x/calendar';
import { Temporal } from 'temporal-polyfill';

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
