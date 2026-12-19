import { QUADRANT_IDS, type QuadrantId } from '@app/shared';

export type QuadrantCounts = Record<QuadrantId, number>;

const MUTE_STORAGE_KEY = 'waymark:sound-muted';

/**
 * Returns quadrants that transitioned from having at least 1 open task
 * to 0 open tasks. Returns an empty list on initial load (`prev === null`).
 */
export function findClearedQuadrants(
  prev: QuadrantCounts | null,
  next: QuadrantCounts,
): QuadrantId[] {
  if (!prev) {
    return [];
  }

  return QUADRANT_IDS.filter((id) => prev[id] > 0 && next[id] === 0);
}

export function readSoundMuted(): boolean {
  try {
    return window.localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function writeSoundMuted(muted: boolean): void {
  try {
    window.localStorage.setItem(MUTE_STORAGE_KEY, String(muted));
  } catch {
    // Ignore storage errors (private mode / blocked storage).
  }
}
