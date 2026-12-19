import { generateKeyPairSync } from 'node:crypto';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { extractBearerToken, generateApiToken, hashApiToken } from './tokens';

const require = createRequire(import.meta.url);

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

  it('loads jwks-rsa with CJS jose and exports SPKI PEM for verifyIdToken', async () => {
    const { retrieveSigningKeys } = require('jwks-rsa/src/utils') as {
      retrieveSigningKeys: (
        jwks: Array<Record<string, unknown>>,
      ) => Promise<Array<{ getPublicKey: () => string }>>;
    };
    const { publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    const jwk = publicKey.export({ format: 'jwk' });
    const keys = await retrieveSigningKeys([{ ...jwk, kid: 'k1', use: 'sig', alg: 'RS256' }]);
    expect(keys).toHaveLength(1);
    expect(keys[0].getPublicKey()).toContain('BEGIN PUBLIC KEY');
  });
});
