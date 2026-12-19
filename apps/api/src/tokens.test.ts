import { describe, expect, it } from 'vitest';
import { extractBearerToken, generateApiToken, hashApiToken } from './tokens';

describe('API tokens', () => {
  it('generates prefixed tokens and stores only deterministic SHA-256 hashes', () => {
    const first = generateApiToken();
    const second = generateApiToken();
    expect(first.raw.startsWith('wm_')).toBe(true);
    expect(first.prefix).toBe(first.raw.slice(0, 10));
    expect(first.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(first.hash).toBe(hashApiToken(first.raw));
    expect(first.hash).not.toBe(first.raw);
    expect(first.hash).not.toBe(second.hash);
  });

  it('extracts Bearer tokens strictly', () => {
    expect(extractBearerToken('Bearer wm_abc123')).toBe('wm_abc123');
    expect(extractBearerToken('bearer wm_abc123')).toBe('wm_abc123');
    expect(extractBearerToken('Basic abc')).toBeNull();
    expect(extractBearerToken(undefined)).toBeNull();
  });
});
