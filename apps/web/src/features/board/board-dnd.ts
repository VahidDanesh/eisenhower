import { compareRanks, type Task, type TaskStatus } from '@app/shared';
import { computeRankUpdates } from '@/features/tasks/rank-updates';

export const INBOX_COLUMN_ID = '__inbox__';

export interface BoardMoveResult {
  taskId: string;
  statusId: string | null;
  /** Rank writes: the moved task first, then any cards that shared its new neighbour's rank. */
  ranks: { taskId: string; rank: string }[];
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

  const statusById = new Map(statuses.map((s) => [s.id, s]));
  const isColumnId = overId === INBOX_COLUMN_ID || statusById.has(overId);
  const overTask = tasks.find((task) => task.id === overId);
  if (!isColumnId && !overTask) return null;

  const destId = isColumnId ? overId : overTask?.statusId;
  const targetStatus = destId ? statusById.get(destId) : undefined;
  const column = groupTasksByStatus(tasks, statuses)[targetStatus?.id ?? INBOX_COLUMN_ID];

  return {
    taskId: activeId,
    statusId: targetStatus?.id ?? null,
    ranks: computeRankUpdates(column, activeId, overId, 'boardRank'),
    shouldComplete: targetStatus?.kind === 'done' ? true : activeTask.completedAt ? false : null,
  };
}
