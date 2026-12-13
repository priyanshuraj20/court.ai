import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { authRateLimiter } from '../../middleware/rate-limit.js';
import { validate } from '../../middleware/validate.js';
import {
  acceptInvitationHandler,
  loginHandler,
  logoutHandler,
  meHandler,
  refreshHandler,
  registerCitizenHandler,
  registerLawyerHandler,
  registerWithLicenseHandler,
} from './auth.controller.js';
import {
  acceptInvitationSchema,
  loginSchema,
  registerCitizenSchema,
  registerLawyerSchema,
  registerWithLicenseSchema,
} from './auth.schemas.js';

export const authRouter = Router();

authRouter.post('/login', authRateLimiter, validate(loginSchema), loginHandler);
authRouter.post('/refresh', refreshHandler);
authRouter.post('/logout', logoutHandler);
authRouter.get('/me', requireAuth, meHandler);
authRouter.post(
  '/invitations/accept',
  authRateLimiter,
  validate(acceptInvitationSchema),
  acceptInvitationHandler,
);
authRouter.post(
  '/register/license',
  authRateLimiter,
  validate(registerWithLicenseSchema),
  registerWithLicenseHandler,
);
authRouter.post(
  '/register/lawyer',
  authRateLimiter,
  validate(registerLawyerSchema),
  registerLawyerHandler,
);
authRouter.post(
  '/register/citizen',
  authRateLimiter,
  validate(registerCitizenSchema),
  registerCitizenHandler,
);
