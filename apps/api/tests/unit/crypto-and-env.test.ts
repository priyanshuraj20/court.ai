import { describe, expect, it } from 'vitest';
import { getEnv, resetEnvCache } from '../../src/config/env.js';
import {
  generateLicenseKey,
  generateRandomToken,
  hashPassword,
  hashToken,
  normalizeLicenseKey,
  signAccessToken,
  verifyAccessToken,
  verifyPassword,
} from '../../src/utils/crypto.js';

describe('Crypto & Env utilities', () => {
  it('hashes and verifies passwords with Argon2id', async () => {
    const hash = await hashPassword('StrongPass!23');
    expect(hash).toContain('$argon2id$');
    expect(await verifyPassword(hash, 'StrongPass!23')).toBe(true);
    expect(await verifyPassword(hash, 'WrongPass!23')).toBe(false);
  });

  it('generates high-entropy tokens and deterministic SHA-256 hashes', () => {
    const t1 = generateRandomToken(32);
    const t2 = generateRandomToken(32);
    expect(t1).not.toBe(t2);
    expect(t1.length).toBeGreaterThanOrEqual(40);
    expect(hashToken(t1)).toBe(hashToken(t1));
    expect(hashToken(t1)).toHaveLength(64);
  });

  it('signs and verifies access JWTs', () => {
    process.env.DATABASE_URL = 'postgresql://courtai:test@localhost:5432/courtai';
    process.env.ACCESS_TOKEN_SECRET = 'test-access-secret-must-be-at-least-32-chars';
    process.env.REFRESH_TOKEN_SECRET = 'test-refresh-secret-must-be-at-least-32-chars';
    resetEnvCache();

    const jwt = signAccessToken({ sub: 'user-1', role: 'SUPER_ADMIN', courtId: null });
    const decoded = verifyAccessToken(jwt);
    expect(decoded.sub).toBe('user-1');
    expect(decoded.role).toBe('SUPER_ADMIN');
    expect(decoded.courtId).toBeNull();
  });

  it('fails fast when required env secrets are too short', () => {
    const prev = process.env.ACCESS_TOKEN_SECRET;
    process.env.DATABASE_URL = 'postgresql://courtai:test@localhost:5432/courtai';
    process.env.ACCESS_TOKEN_SECRET = 'short';
    process.env.REFRESH_TOKEN_SECRET = 'test-refresh-secret-must-be-at-least-32-chars';
    resetEnvCache();

    expect(() => getEnv()).toThrow(/Invalid environment configuration/);
    process.env.ACCESS_TOKEN_SECRET = prev;
    resetEnvCache();
  });

  it('generates 16-char XXXX-XXXX-XXXX-XXXX license keys without ambiguous chars and normalizes input', () => {
    const k1 = generateLicenseKey();
    const k2 = generateLicenseKey();
    expect(k1).toMatch(/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
    expect(k1).not.toBe(k2);
    expect(normalizeLicenseKey(`  ${k1.toLowerCase()}  `)).toBe(k1.replace(/-/g, ''));
    expect(normalizeLicenseKey('ab cd-ef23-gh45-jk67')).toBe('ABCDEF23GH45JK67');
  });
});
