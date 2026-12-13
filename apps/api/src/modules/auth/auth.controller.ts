import type { NextFunction, Request, Response } from 'express';
import { getEnv } from '../../config/env.js';
import type {
  AcceptInvitationInput,
  LoginInput,
  RegisterCitizenInput,
  RegisterLawyerInput,
  RegisterWithLicenseInput,
} from './auth.schemas.js';
import * as authService from './auth.service.js';

const REFRESH_COOKIE_NAME = 'courtai_refresh';

function setRefreshCookie(res: Response, refreshToken: string): void {
  const env = getEnv();
  const isProd = env.NODE_ENV === 'production';
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
    path: '/api/v1/auth',
    maxAge: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
  });
}

function clearRefreshCookie(res: Response): void {
  const isProd = getEnv().NODE_ENV === 'production';
  res.clearCookie(REFRESH_COOKIE_NAME, {
    path: '/api/v1/auth',
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
  });
}

export async function loginHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await authService.login(req.body as LoginInput, req.correlationId);
    setRefreshCookie(res, result.refreshToken);
    res.json({ data: result.session });
  } catch (err) {
    next(err);
  }
}

export async function refreshHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const rawRefresh = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    const result = await authService.refreshSession(rawRefresh);
    setRefreshCookie(res, result.refreshToken);
    res.json({ data: result.session });
  } catch (err) {
    clearRefreshCookie(res);
    next(err);
  }
}

export async function logoutHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const rawRefresh = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    await authService.logout(rawRefresh);
    clearRefreshCookie(res);
    res.json({ data: { loggedOut: true } });
  } catch (err) {
    next(err);
  }
}

export function meHandler(req: Request, res: Response): void {
  res.json({ data: req.auth });
}

export async function acceptInvitationHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await authService.acceptCourtAdminInvitation(
      req.body as AcceptInvitationInput,
      req.correlationId,
    );
    setRefreshCookie(res, result.refreshToken);
    res.status(201).json({ data: result.session });
  } catch (err) {
    next(err);
  }
}

export async function registerLawyerHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await authService.registerLawyer(
      req.body as RegisterLawyerInput,
      req.correlationId,
    );
    setRefreshCookie(res, result.refreshToken);
    res.status(201).json({ data: result.session });
  } catch (err) {
    next(err);
  }
}

export async function registerWithLicenseHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await authService.registerWithLicense(
      req.body as RegisterWithLicenseInput,
      req.correlationId,
    );
    setRefreshCookie(res, result.refreshToken);
    res.status(201).json({ data: result.session });
  } catch (err) {
    next(err);
  }
}

export async function registerCitizenHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await authService.registerCitizen(
      req.body as RegisterCitizenInput,
      req.correlationId,
    );
    setRefreshCookie(res, result.refreshToken);
    res.status(201).json({ data: result.session });
  } catch (err) {
    next(err);
  }
}
