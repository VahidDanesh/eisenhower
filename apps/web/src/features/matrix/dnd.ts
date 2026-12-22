import { QUADRANT_IDS, type MoveTaskInput, type QuadrantId, type Task } from '@app/shared';
import { computeRankUpdates } from '@/features/tasks/rank-updates';
import { groupTasksByQuadrant } from './quadrants';

function isQuadrantId(value: string): value is QuadrantId {
  return (QUADRANT_IDS as readonly string[]).includes(value);
}

/**
 * Computes the Firestore move updates (`quadrant` + fractional `rank`) when a task card is
 * dropped onto another task card or a quadrant column. Empty when nothing moves.
 */
export function computeTaskMove(tasks: Task[], activeId: string, overId: string): MoveTaskInput[] {
  const activeTask = tasks.find((task) => task.id === activeId);
  const quadrant = isQuadrantId(overId)
    ? overId
    : tasks.find((task) => task.id === overId)?.quadrant;
  if (activeId === overId || !activeTask?.quadrant || !quadrant) return [];

  const column = groupTasksByQuadrant(tasks)[quadrant];
  return computeRankUpdates(column, activeId, overId, 'rank').map((update) => ({
    ...update,
    quadrant,
  }));
}
