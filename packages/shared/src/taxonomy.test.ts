import { describe, expect, it } from 'vitest';
import { DEFAULT_STATUSES, labelSchema, statusSchema } from './taxonomy';

describe('taxonomy schemas', () => {
  it('validates labels and statuses with hex colors', () => {
    expect(labelSchema.safeParse({ id: 'l1', name: 'Work', color: '#0f766e' }).success).toBe(true);
    expect(labelSchema.safeParse({ id: 'l1', name: 'Work', color: 'teal' }).success).toBe(false);
    expect(
      statusSchema.safeParse({
        id: 's1',
        name: 'Review',
        color: '#2563eb',
        rank: 'a1',
        kind: 'doing',
      }).success,
    ).toBe(true);
    expect(
      statusSchema.safeParse({
        id: 's1',
        name: 'Review',
        color: '#2563eb',
        rank: 'a1',
        kind: 'other',
      }).success,
    ).toBe(false);
  });

  it('defines default Todo, Doing, Done statuses', () => {
    expect(DEFAULT_STATUSES.map((s) => s.kind)).toEqual(['todo', 'doing', 'done']);
  });
});
