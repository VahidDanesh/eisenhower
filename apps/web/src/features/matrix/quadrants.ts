import { QUADRANT_IDS, type QuadrantId, type Task } from '@app/shared';
import { compareRanks } from '@app/shared';
import { generateKeyBetween } from 'fractional-indexing';

export interface QuadrantMeta {
  id: QuadrantId;
  titleKey: string;
  placeholderKey: string;
  headerBgClass: string;
}

export const QUADRANTS: readonly QuadrantMeta[] = [
  {
    id: 'doFirst',
    titleKey: 'matrix.quadrants.doFirst.title',
    placeholderKey: 'matrix.quadrants.doFirst.placeholder',
    headerBgClass: 'bg-quadrant-do-first text-white',
  },
  {
    id: 'schedule',
    titleKey: 'matrix.quadrants.schedule.title',
    placeholderKey: 'matrix.quadrants.schedule.placeholder',
    headerBgClass: 'bg-quadrant-schedule text-white',
  },
  {
    id: 'delegate',
    titleKey: 'matrix.quadrants.delegate.title',
    placeholderKey: 'matrix.quadrants.delegate.placeholder',
    headerBgClass: 'bg-quadrant-delegate text-white',
  },
  {
    id: 'dontDo',
    titleKey: 'matrix.quadrants.dontDo.title',
    placeholderKey: 'matrix.quadrants.dontDo.placeholder',
    headerBgClass: 'bg-quadrant-dont-do text-white',
  },
];

export type GroupedTasks = Record<QuadrantId, Task[]>;

export function groupTasksByQuadrant(tasks: Task[]): GroupedTasks {
  const grouped: GroupedTasks = {
    doFirst: [],
    schedule: [],
    delegate: [],
    dontDo: [],
  };

  for (const task of tasks) {
    if (task.quadrant) {
      grouped[task.quadrant].push(task);
    }
  }

  for (const id of QUADRANT_IDS) {
    grouped[id].sort((a, b) => compareRanks(a.rank, b.rank));
  }

  return grouped;
}

export function nextRankForQuadrant(tasks: Task[]): string {
  const lastRank = tasks.length > 0 ? tasks[tasks.length - 1].rank : null;
  return generateKeyBetween(lastRank, null);
}
