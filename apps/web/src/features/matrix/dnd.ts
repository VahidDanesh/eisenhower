import { QUADRANT_IDS, type MoveTaskInput, type QuadrantId, type Task } from '@app/shared';
import { generateKeyBetween } from 'fractional-indexing';
import { groupTasksByQuadrant } from './quadrants';

function isQuadrantId(value: string): value is QuadrantId {
  return (QUADRANT_IDS as readonly string[]).includes(value);
}

/**
 * Computes a single Firestore move update (`quadrant` + fractional `rank`)
 * when a task card is dropped onto another task card or an empty quadrant column.
 */
export function computeTaskMove(
  tasks: Task[],
  activeId: string,
  overId: string,
): MoveTaskInput | null {
  if (!activeId || !overId || activeId === overId) {
    return null;
  }

  const activeTask = tasks.find((task) => task.id === activeId);
  if (!activeTask || !activeTask.quadrant) {
    return null;
  }

  const grouped = groupTasksByQuadrant(tasks);

  // Case 1: dropped directly onto a quadrant column container
  if (isQuadrantId(overId)) {
    const dest = grouped[overId].filter((task) => task.id !== activeId);
    const prevRank = dest.length > 0 ? dest[dest.length - 1].rank : null;
    const rank = generateKeyBetween(prevRank, null);
    if (activeTask.quadrant === overId && activeTask.rank === rank) {
      return null;
    }
    return { taskId: activeId, quadrant: overId, rank };
  }

  // Case 2: dropped onto another task card
  const overTask = tasks.find((task) => task.id === overId);
  if (!overTask || !overTask.quadrant) {
    return null;
  }

  const destQuadrant = overTask.quadrant;
  const fullDest = grouped[destQuadrant];
  const overIndexInFull = fullDest.findIndex((task) => task.id === overId);
  const activeIndexInFull = fullDest.findIndex((task) => task.id === activeId);

  const withoutActive = fullDest.filter((task) => task.id !== activeId);
  const overIndex = withoutActive.findIndex((task) => task.id === overId);

  const movingDownSameColumn =
    activeTask.quadrant === destQuadrant &&
    activeIndexInFull !== -1 &&
    activeIndexInFull < overIndexInFull;

  const insertIndex = movingDownSameColumn ? overIndex + 1 : overIndex;
  const prevRank = insertIndex > 0 ? withoutActive[insertIndex - 1].rank : null;
  const nextRank = insertIndex < withoutActive.length ? withoutActive[insertIndex].rank : null;

  return {
    taskId: activeId,
    quadrant: destQuadrant,
    rank: generateKeyBetween(prevRank, nextRank),
  };
}
