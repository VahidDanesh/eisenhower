import { z } from 'zod';
import { TASK_ID_MAX_LENGTH } from './tasks';

export const FOCUS_PRESET_MINUTES = [5, 15, 25, 45] as const;
export const FOCUS_MAX_SECONDS = 4 * 60 * 60;

export const focusSessionSchema = z
  .object({
    taskId: z.string().min(1).max(TASK_ID_MAX_LENGTH),
    startedAt: z.date(),
    plannedSec: z.number().int().min(1).max(FOCUS_MAX_SECONDS),
    actualSec: z.number().int().min(0).max(FOCUS_MAX_SECONDS),
    finished: z.boolean(),
  })
  .strict();
export type FocusSession = z.infer<typeof focusSessionSchema>;

export function todayDateKey(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(clamped / 3600);
  const minutes = Math.floor((clamped % 3600) / 60);
  const seconds = clamped % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}
