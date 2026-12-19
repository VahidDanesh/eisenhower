import { QUADRANT_IDS, compareRanks, type QuadrantId, type Task } from '@app/shared';
import { generateKeyBetween } from 'fractional-indexing';

export interface QuadrantMeta {
  id: QuadrantId;
  titleKey: string;
  subtitleKey: string;
  placeholderKey: string;
  headerBgClass: string;
  textClass: string;
  borderLeftClass: string;
}

export const QUADRANTS: readonly QuadrantMeta[] = [
  {
    id: 'doFirst',
    titleKey: 'matrix.quadrants.doFirst.title',
    subtitleKey: 'matrix.quadrants.doFirst.subtitle',
    placeholderKey: 'matrix.quadrants.doFirst.placeholder',
    headerBgClass: 'bg-quadrant-do-first text-white',
    textClass: 'text-quadrant-do-first',
    borderLeftClass: 'border-l-[3px] border-l-quadrant-do-first',
  },
  {
    id: 'schedule',
    titleKey: 'matrix.quadrants.schedule.title',
    subtitleKey: 'matrix.quadrants.schedule.subtitle',
    placeholderKey: 'matrix.quadrants.schedule.placeholder',
    headerBgClass: 'bg-quadrant-schedule text-white',
    textClass: 'text-quadrant-schedule',
    borderLeftClass: 'border-l-[3px] border-l-quadrant-schedule',
  },
  {
    id: 'delegate',
    titleKey: 'matrix.quadrants.delegate.title',
    subtitleKey: 'matrix.quadrants.delegate.subtitle',
    placeholderKey: 'matrix.quadrants.delegate.placeholder',
    headerBgClass: 'bg-quadrant-delegate text-white',
    textClass: 'text-quadrant-delegate',
    borderLeftClass: 'border-l-[3px] border-l-quadrant-delegate',
  },
  {
    id: 'dontDo',
    titleKey: 'matrix.quadrants.dontDo.title',
    subtitleKey: 'matrix.quadrants.dontDo.subtitle',
    placeholderKey: 'matrix.quadrants.dontDo.placeholder',
    headerBgClass: 'bg-quadrant-dont-do text-white',
    textClass: 'text-quadrant-dont-do',
    borderLeftClass: 'border-l-[3px] border-l-quadrant-dont-do',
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
  const firstRank = tasks.length > 0 ? tasks[0].rank : null;
  return generateKeyBetween(null, firstRank);
}
