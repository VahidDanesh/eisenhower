import { describe, expect, it } from 'vitest';
import { hasFeature, requiredPlanFor } from './plans';

describe('plans', () => {
  it('grants General features to general and president, not free', () => {
    expect(hasFeature('free', 'taskDetails')).toBe(false);
    expect(hasFeature('free', 'inbox')).toBe(false);
    expect(hasFeature('free', 'darkMode')).toBe(false);
    expect(hasFeature('general', 'taskDetails')).toBe(true);
    expect(hasFeature('general', 'inbox')).toBe(true);
    expect(hasFeature('general', 'darkMode')).toBe(true);
    expect(hasFeature('president', 'taskDetails')).toBe(true);
  });

  it('restricts President features to president only', () => {
    expect(hasFeature('free', 'board')).toBe(false);
    expect(hasFeature('general', 'board')).toBe(false);
    expect(hasFeature('president', 'board')).toBe(true);
    expect(requiredPlanFor('board')).toBe('president');
    expect(requiredPlanFor('inbox')).toBe('general');
  });
});
