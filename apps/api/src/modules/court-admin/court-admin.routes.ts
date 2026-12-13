import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { ForbiddenError } from '../../utils/errors.js';
import {
  activateCourtUserHandler,
  courtAuditLogsHandler,
  createLicenseHandler,
  dashboardHandler,
  deactivateCourtUserHandler,
  listCourtUsersHandler,
  listLicensesHandler,
  revokeLicenseHandler,
} from './court-admin.controller.js';
import {
  courtAuditQuerySchema,
  createLicenseSchema,
  licenseIdParamsSchema,
  listCourtUsersQuerySchema,
  listLicensesQuerySchema,
  userIdParamsSchema,
} from './court-admin.schemas.js';

export const courtAdminRouter = Router();

courtAdminRouter.use(requireAuth, requireRole('COURT_ADMIN'), (req, _res, next) => {
  if (!req.auth?.courtId) {
    next(new ForbiddenError('Court Admin account is not bound to an active court'));
    return;
  }
  if (typeof req.query.courtId === 'string' || (req.body && typeof req.body.courtId === 'string')) {
    next(new ForbiddenError('Court scope cannot be overridden by client parameters'));
    return;
  }
  next();
});

courtAdminRouter.get('/dashboard', dashboardHandler);

courtAdminRouter.get('/licenses', validate(listLicensesQuerySchema, 'query'), listLicensesHandler);
courtAdminRouter.post('/licenses', validate(createLicenseSchema), createLicenseHandler);
courtAdminRouter.post(
  '/licenses/:id/revoke',
  validate(licenseIdParamsSchema, 'params'),
  revokeLicenseHandler,
);

courtAdminRouter.get('/users', validate(listCourtUsersQuerySchema, 'query'), listCourtUsersHandler);
courtAdminRouter.post(
  '/users/:id/activate',
  validate(userIdParamsSchema, 'params'),
  activateCourtUserHandler,
);
courtAdminRouter.post(
  '/users/:id/deactivate',
  validate(userIdParamsSchema, 'params'),
  deactivateCourtUserHandler,
);

courtAdminRouter.get('/audit-logs', validate(courtAuditQuerySchema, 'query'), courtAuditLogsHandler);
