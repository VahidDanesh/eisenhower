import { describe, expect, it } from 'vitest';
import { QUADRANT_IDS } from './index';

describe('QUADRANT_IDS', () => {
  it('defines the four standard matrix quadrants', () => {
    expect(QUADRANT_IDS).toEqual(['doFirst', 'schedule', 'delegate', 'dontDo']);
  });
});
