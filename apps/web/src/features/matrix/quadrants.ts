import { compareRanks, QUADRANT_IDS, type QuadrantId, type Task } from '@app/shared';
import { generateKeyBetween } from 'fractional-indexing';

export interface QuadrantMeta {
  id: QuadrantId;
  titleKey: string;
  subtitleKey: string;
  dotClass: string;
  headerBgClass: string;
  borderAccentClass: string;
}

export const QUADRANTS: readonly QuadrantMeta[] = [
  {
    id: 'doFirst',
    titleKey: 'matrix.quadrants.doFirst.title',
    subtitleKey: 'matrix.quadrants.doFirst.subtitle',
    dotClass: 'bg-quadrant-do-first',
    headerBgClass: 'bg-quadrant-do-first-soft',
    borderAccentClass: 'border-t-quadrant-do-first',
  },
  {
    id: 'schedule',
    titleKey: 'matrix.quadrants.schedule.title',
    subtitleKey: 'matrix.quadrants.schedule.subtitle',
    dotClass: 'bg-quadrant-schedule',
    headerBgClass: 'bg-quadrant-schedule-soft',
    borderAccentClass: 'border-t-quadrant-schedule',
  },
  {
    id: 'delegate',
    titleKey: 'matrix.quadrants.delegate.title',
    subtitleKey: 'matrix.quadrants.delegate.subtitle',
    dotClass: 'bg-quadrant-delegate',
    headerBgClass: 'bg-quadrant-delegate-soft',
    borderAccentClass: 'border-t-quadrant-delegate',
  },
  {
    id: 'dontDo',
    titleKey: 'matrix.quadrants.dontDo.title',
    subtitleKey: 'matrix.quadrants.dontDo.subtitle',
    dotClass: 'bg-quadrant-dont-do',
    headerBgClass: 'bg-quadrant-dont-do-soft',
    borderAccentClass: 'border-t-quadrant-dont-do',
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
