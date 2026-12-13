import crypto from 'node:crypto';
import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import type { AnyUserRole } from '@court-ai/shared-types';
import { getEnv } from '../config/env.js';

export interface AccessTokenPayload {
  sub: string;
  role: AnyUserRole;
  courtId: string | null;
}

export async function hashPassword(plain: string): Promise<string> {
  return argon2.hash(plain, { type: argon2.argon2id });
}

export async function verifyPassword(hash: string, plain: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, plain);
  } catch {
    return false;
  }
}

export function generateRandomToken(byteLength = 32): string {
  return crypto.randomBytes(byteLength).toString('base64url');
}

const LICENSE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Generates a 16-character unambiguous uppercase alphanumeric key formatted as XXXX-XXXX-XXXX-XXXX. */
export function generateLicenseKey(): string {
  let raw = '';
  for (let i = 0; i < 16; i += 1) {
    raw += LICENSE_ALPHABET[crypto.randomInt(0, LICENSE_ALPHABET.length)]!;
  }
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}`;
}

export function normalizeLicenseKey(rawKey: string): string {
  return rawKey.replace(/[\s-]+/g, '').toUpperCase();
}

export function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function signAccessToken(payload: AccessTokenPayload): string {
  const env = getEnv();
  return jwt.sign(payload, env.ACCESS_TOKEN_SECRET, {
    expiresIn: env.ACCESS_TOKEN_TTL as jwt.SignOptions['expiresIn'],
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const env = getEnv();
  const decoded = jwt.verify(token, env.ACCESS_TOKEN_SECRET);
  if (typeof decoded === 'string' || !decoded.sub || !decoded.role) {
    throw new Error('Invalid token payload');
  }
  return {
    sub: decoded.sub,
    role: decoded.role as AnyUserRole,
    courtId: (decoded.courtId as string | null | undefined) ?? null,
  };
}
