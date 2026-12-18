export const QUADRANT_IDS = ['doFirst', 'schedule', 'delegate', 'dontDo'] as const;

export type QuadrantId = (typeof QUADRANT_IDS)[number];
