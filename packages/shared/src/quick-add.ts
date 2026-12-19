import * as chrono from 'chrono-node';
import { QUADRANT_IDS, TASK_LABEL_IDS_MAX, type QuadrantId } from './tasks';

export interface ParsedQuickAdd {
  title: string;
  dueDate: string | null;
  labelIds: string[];
  quadrant: QuadrantId | null;
}

function toPlainDateString(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Parses a quick-add task line:
 * - `#label` → `labelIds`
 * - `!1`–`!4` → `quadrant` (`doFirst`..`dontDo`)
 * - natural-language date (via `chrono-node`) → `dueDate` (`YYYY-MM-DD`)
 */
export function parseQuickAdd(input: string, referenceDate = new Date()): ParsedQuickAdd {
  let working = input;
  const labelIds: string[] = [];
  let quadrant: QuadrantId | null = null;

  working = working.replace(/(^|\s)#([a-zA-Z0-9_-]+)/g, (_match, prefix: string, tag: string) => {
    const normalized = tag.toLowerCase();
    if (!labelIds.includes(normalized) && labelIds.length < TASK_LABEL_IDS_MAX) {
      labelIds.push(normalized);
    }
    return prefix;
  });

  working = working.replace(/(^|\s)!([1-4])(?=\s|$)/g, (_match, prefix: string, num: string) => {
    quadrant = QUADRANT_IDS[Number(num) - 1] ?? null;
    return prefix;
  });

  let dueDate: string | null = null;
  const parsedDates = chrono.parse(working, referenceDate, { forwardDate: true });
  if (parsedDates.length > 0) {
    const first = parsedDates[0];
    const start = first.start;
    const year = start.get('year');
    const month = start.get('month');
    const day = start.get('day');
    if (year !== null && month !== null && day !== null) {
      dueDate = toPlainDateString(year, month, day);
      working = working.slice(0, first.index) + working.slice(first.index + first.text.length);
    }
  }

  const title = working.replace(/\s+/g, ' ').trim();
  return { title, dueDate, labelIds, quadrant };
}
