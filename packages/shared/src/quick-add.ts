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

const TIME =
  /(?:at\s+)?(?:\d{1,2}(?::\d{2})?\s*-\s*)?(?:\d{1,2}(?::\d{2})?\s*[ap]m\b|\d{1,2}:\d{2}|\b(?:noon|midnight|morning|afternoon|evening|night|tonight)\b)/i;

/** Whether a chrono match is clearly a day, not a word or amount that belongs to the title. */
function isClearDate({ text, start, end }: chrono.ParsedResult, isLast: boolean): boolean {
  if (!start.isCertain('day') && !start.isCertain('weekday')) return false;
  // A task has one day, so "mon-fri" stays in the title.
  if (end && end.date().toDateString() !== start.date().toDateString()) return false;
  if (
    /^(now|24\/7)$/i.test(text) ||
    /\b(\d+|an?)\s*(s|secs?|seconds?|m|mins?|minutes?|h|hrs?|hours?)\b/i.test(text)
  ) {
    return false;
  }
  // "5 days" is an amount; "in 5 days" and "next week" are dates.
  if (/\b(days?|weeks?|months?|years?)\b/i.test(text)) {
    return /^(in|next|end of|(the |a )?day after)\b/i.test(text);
  }
  // "Buy sun cream" and "10/12 slides", but "Call Anna sun" and "Pay rent 25/12".
  return isLast || !/^(sun|sat|weekend|\d+\/\d+)$/i.test(text);
}

/**
 * Parses a quick-add task line:
 * - `#label` → `labelIds`
 * - `!1`–`!4` → `quadrant` (`doFirst`..`dontDo`)
 * - natural-language date (via `chrono-node`) → `dueDate` (`YYYY-MM-DD`)
 *   Times stay in the title, because tasks only store a day.
 *
 * With `quadrantOnly`, dates and labels stay in the title: the Free plan cannot save them.
 */
export function parseQuickAdd(
  input: string,
  referenceDate = new Date(),
  quadrantOnly = false,
): ParsedQuickAdd {
  let working = input;
  const labelIds: string[] = [];
  let quadrant: QuadrantId | null = null;

  if (!quadrantOnly) {
    working = working.replace(/(^|\s)#([a-zA-Z0-9_-]+)/g, (_match, prefix: string, tag: string) => {
      const normalized = tag.toLowerCase();
      if (!labelIds.includes(normalized) && labelIds.length < TASK_LABEL_IDS_MAX) {
        labelIds.push(normalized);
      }
      return prefix;
    });
  }

  working = working.replace(/(^|\s)!([1-4])(?=\s|$)/g, (_match, prefix: string, num: string) => {
    quadrant = QUADRANT_IDS[Number(num) - 1] ?? null;
    return prefix;
  });

  let dueDate: string | null = null;
  const found = quadrantOnly
    ? undefined
    : chrono
        .parse(working, referenceDate, { forwardDate: true })
        .find((result) =>
          isClearDate(result, !working.slice(result.index + result.text.length).trim()),
        );
  if (found) {
    const { start, text, index } = found;
    dueDate = toPlainDateString(start.get('year')!, start.get('month')!, start.get('day')!);
    const time = TIME.exec(text)?.[0] ?? (start.isCertain('hour') ? text : '');
    working = `${working.slice(0, index)} ${time} ${working.slice(index + text.length)}`;
  }

  const title = working.replace(/\s+/g, ' ').trim();
  return { title, dueDate, labelIds, quadrant };
}
