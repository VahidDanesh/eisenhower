import { compareRanks, type Task, type TaskStatus } from '@app/shared';
import { generateKeyBetween } from 'fractional-indexing';

export const INBOX_COLUMN_ID = '__inbox__';

export interface BoardMoveResult {
  taskId: string;
  statusId: string | null;
  boardRank: string;
  shouldComplete: boolean | null;
}

export function groupTasksByStatus(tasks: Task[], statuses: TaskStatus[]): Record<string, Task[]> {
  const grouped: Record<string, Task[]> = { [INBOX_COLUMN_ID]: [] };
  const validIds = new Set(statuses.map((s) => s.id));
  for (const status of statuses) {
    grouped[status.id] = [];
  }
  for (const task of tasks) {
    const col = task.statusId && validIds.has(task.statusId) ? task.statusId : INBOX_COLUMN_ID;
    grouped[col].push(task);
  }
  for (const key of Object.keys(grouped)) {
    grouped[key].sort((a, b) => compareRanks(a.boardRank, b.boardRank));
  }
  return grouped;
}

export function computeBoardMove(
  tasks: Task[],
  statuses: TaskStatus[],
  activeId: string,
  overId: string,
): BoardMoveResult | null {
  if (!activeId || !overId || activeId === overId) return null;
  const activeTask = tasks.find((task) => task.id === activeId);
  if (!activeTask) return null;

  const grouped = groupTasksByStatus(tasks, statuses);
  const statusById = new Map(statuses.map((s) => [s.id, s]));
  const isColumnId = overId === INBOX_COLUMN_ID || statusById.has(overId);

  if (isColumnId) {
    const dest = (grouped[overId] ?? []).filter((t) => t.id !== activeId);
    const firstRank = dest.length > 0 ? dest[0].boardRank : null;
    const targetStatusId = overId === INBOX_COLUMN_ID ? null : overId;
    const targetStatus = targetStatusId ? statusById.get(targetStatusId) : undefined;
    return {
      taskId: activeId,
      statusId: targetStatusId,
      boardRank: generateKeyBetween(null, firstRank),
      shouldComplete: targetStatus?.kind === 'done' ? true : activeTask.completedAt ? false : null,
    };
  }

  const overTask = tasks.find((task) => task.id === overId);
  if (!overTask) return null;
  const destCol =
    overTask.statusId && statusById.has(overTask.statusId) ? overTask.statusId : INBOX_COLUMN_ID;
  const dest = (grouped[destCol] ?? []).filter((t) => t.id !== activeId);
  const overIndex = dest.findIndex((t) => t.id === overId);
  const prevRank = overIndex > 0 ? dest[overIndex - 1].boardRank : null;
  const nextRank = overIndex >= 0 ? dest[overIndex].boardRank : null;
  const targetStatusId = destCol === INBOX_COLUMN_ID ? null : destCol;
  const targetStatus = targetStatusId ? statusById.get(targetStatusId) : undefined;

  return {
    taskId: activeId,
    statusId: targetStatusId,
    boardRank: generateKeyBetween(prevRank, nextRank),
    shouldComplete: targetStatus?.kind === 'done' ? true : activeTask.completedAt ? false : null,
  };
}
