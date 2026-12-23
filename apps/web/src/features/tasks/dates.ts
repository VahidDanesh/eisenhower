import { quarterKeyFromYearMonth, type Task } from '@app/shared';

export function todayPlainDate(): string {
  return Temporal.Now.plainDateISO().toString();
}

export function currentQuarterKey(): string {
  const today = Temporal.Now.plainDateISO();
  return quarterKeyFromYearMonth(today.year, today.month);
}

export function isOverdue(dueDate: string | null, today = todayPlainDate()): boolean {
  if (!dueDate) return false;
  return Temporal.PlainDate.compare(dueDate, today) < 0;
}

/** Picked for today, or due today. */
export function isForToday(
  task: Pick<Task, 'today' | 'dueDate'>,
  today = todayPlainDate(),
): boolean {
  return task.today === today || task.dueDate === today;
}

export function dateToPlainDate(date: Date): string {
  return Temporal.PlainDate.from({
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
  }).toString();
}

export function plainDateToDate(value: string): Date {
  const plain = Temporal.PlainDate.from(value);
  return new Date(plain.year, plain.month - 1, plain.day);
}

export function formatPlainDate(value: string): string {
  const plain = Temporal.PlainDate.from(value);
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(
    new Date(plain.year, plain.month - 1, plain.day),
  );
}
