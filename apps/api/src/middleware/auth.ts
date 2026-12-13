import type { NextFunction, Request, Response } from 'express';
import type { AnyUserRole, AuthUserDTO } from '@court-ai/shared-types';
import { prisma } from '../config/db.js';
import { verifyAccessToken } from '../utils/crypto.js';
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js';

declare module 'express-serve-static-core' {
  interface Request {
    auth?: AuthUserDTO;
  }
}

const AUTH_CACHE_TTL_MS = 60_000;
const authUserCache = new Map<string, { value: AuthUserDTO | null; expiresAt: number }>();

export function invalidateAuthUserCache(userId?: string): void {
  if (userId) {
    authUserCache.delete(userId);
    return;
  }
  authUserCache.clear();
}

export async function resolveAuthUser(userId: string): Promise<AuthUserDTO | null> {
  const useCache = process.env.NODE_ENV !== 'test';
  const now = Date.now();
  if (useCache) {
    const cached = authUserCache.get(userId);
    if (cached && cached.expiresAt > now) {
      return cached.value;
    }
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      userCourtRoles: {
        where: { status: 'active' },
        include: { court: true },
        orderBy: { createdAt: 'asc' },
        take: 1,
      },
    },
  });

  if (!user || user.status !== 'active') {
    if (useCache) authUserCache.set(userId, { value: null, expiresAt: now + AUTH_CACHE_TTL_MS });
    return null;
  }

  if (user.globalRole !== 'NONE') {
    const resolved: AuthUserDTO = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.globalRole,
      courtId: null,
      courtName: null,
      preferredLanguage: user.preferredLanguage,
      status: user.status,
    };
    if (useCache) authUserCache.set(userId, { value: resolved, expiresAt: now + AUTH_CACHE_TTL_MS });
    return resolved;
  }

  const courtRole = user.userCourtRoles[0];
  if (!courtRole || courtRole.court.status !== 'active') {
    if (useCache) authUserCache.set(userId, { value: null, expiresAt: now + AUTH_CACHE_TTL_MS });
    return null;
  }

  const resolved: AuthUserDTO = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: courtRole.role,
    courtId: courtRole.courtId,
    courtName: courtRole.court.name,
    preferredLanguage: user.preferredLanguage,
    status: user.status,
  };
  if (useCache) authUserCache.set(userId, { value: resolved, expiresAt: now + AUTH_CACHE_TTL_MS });
  return resolved;
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const header = req.header('authorization');
    if (!header || !header.startsWith('Bearer ')) {
      throw new UnauthorizedError('Missing or invalid authorization header');
    }
    const token = header.slice('Bearer '.length).trim();
    const payload = verifyAccessToken(token);
    const authUser = await resolveAuthUser(payload.sub);
    if (!authUser) {
      throw new UnauthorizedError('Account or court is inactive');
    }
    req.auth = authUser;
    next();
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      next(err);
      return;
    }
    next(new UnauthorizedError('Invalid or expired access token'));
  }
}

export function requireRole(...allowedRoles: AnyUserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new UnauthorizedError('Authentication required'));
      return;
    }
    if (!allowedRoles.includes(req.auth.role)) {
      next(new ForbiddenError('Insufficient permissions for this resource'));
      return;
    }
    next();
  };
}
