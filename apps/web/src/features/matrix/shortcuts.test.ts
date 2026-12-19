import { describe, expect, it } from 'vitest';
import { moveSelectionIndex, SHORTCUTS } from './shortcuts';

describe('shortcuts', () => {
  it('defines all required core shortcuts in one map', () => {
    const ids = SHORTCUTS.map((item) => item.id);
    for (const required of [
      'newTask',
      'nextTask',
      'prevTask',
      'move1',
      'move2',
      'move3',
      'move4',
      'complete',
      'edit',
      'focus',
      'delete',
      'palette',
      'help',
    ]) {
      expect(ids).toContain(required);
    }
  });

  it('cycles selection forward and backward cleanly', () => {
    const ids = ['a', 'b', 'c'];
    expect(moveSelectionIndex(null, ids, 1)).toBe('a');
    expect(moveSelectionIndex(null, ids, -1)).toBe('c');
    expect(moveSelectionIndex('a', ids, 1)).toBe('b');
    expect(moveSelectionIndex('c', ids, 1)).toBe('a');
    expect(moveSelectionIndex('a', ids, -1)).toBe('c');
    expect(moveSelectionIndex('a', [], 1)).toBeNull();
  });
});
