import { describe, expect, it } from 'vitest';
import { findClearedQuadrants, type QuadrantCounts } from './celebration';

const empty: QuadrantCounts = { doFirst: 0, schedule: 0, delegate: 0, dontDo: 0 };

describe('findClearedQuadrants', () => {
  it('never fires on initial load', () => {
    expect(findClearedQuadrants(null, empty)).toEqual([]);
    expect(findClearedQuadrants(null, { ...empty, doFirst: 2 })).toEqual([]);
  });

  it('fires once when a quadrant transitions from >0 to 0', () => {
    const prev: QuadrantCounts = { doFirst: 1, schedule: 2, delegate: 0, dontDo: 0 };
    const next: QuadrantCounts = { doFirst: 0, schedule: 1, delegate: 0, dontDo: 0 };
    expect(findClearedQuadrants(prev, next)).toEqual(['doFirst']);
  });

  it('does not fire again while a quadrant remains empty', () => {
    const prev: QuadrantCounts = { doFirst: 0, schedule: 1, delegate: 0, dontDo: 0 };
    const next: QuadrantCounts = { doFirst: 0, schedule: 1, delegate: 0, dontDo: 0 };
    expect(findClearedQuadrants(prev, next)).toEqual([]);
  });

  it('detects multiple quadrants cleared simultaneously', () => {
    const prev: QuadrantCounts = { doFirst: 1, schedule: 1, delegate: 0, dontDo: 0 };
    expect(findClearedQuadrants(prev, empty)).toEqual(['doFirst', 'schedule']);
  });
});
