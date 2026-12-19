import { describe, expect, it } from 'vitest';
import { verifyCronSecret } from './reminders';

describe('verifyCronSecret', () => {
  it('accepts only exact matches using constant-time comparison', () => {
    expect(verifyCronSecret('super-secret', 'super-secret')).toBe(true);
    expect(verifyCronSecret('super-secreX', 'super-secret')).toBe(false);
    expect(verifyCronSecret('short', 'super-secret')).toBe(false);
    expect(verifyCronSecret(undefined, 'super-secret')).toBe(false);
    expect(verifyCronSecret('super-secret', undefined)).toBe(false);
    expect(verifyCronSecret('', '')).toBe(false);
  });
});
