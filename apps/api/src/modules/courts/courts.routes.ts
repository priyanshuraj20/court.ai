import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  activateCourtHandler,
  createCourtHandler,
  createInvitationHandler,
  dashboardHandler,
  deactivateCourtHandler,
  listCourtsHandler,
  listInvitationsHandler,
  listLawyersHandler,
  revokeInvitationHandler,
  updateCourtHandler,
  verifyLawyerHandler,
} from './courts.controller.js';
import {
  courtIdParamsSchema,
  createCourtSchema,
  createInvitationSchema,
  invitationIdParamsSchema,
  lawyerProfileIdParamsSchema,
  listInvitationsQuerySchema,
  listLawyersQuerySchema,
  paginationQuerySchema,
  updateCourtSchema,
  verifyLawyerSchema,
} from './courts.schemas.js';

export const superAdminRouter = Router();

superAdminRouter.use(requireAuth, requireRole('SUPER_ADMIN'));

superAdminRouter.get('/dashboard', dashboardHandler);

superAdminRouter.get('/courts', validate(paginationQuerySchema, 'query'), listCourtsHandler);
superAdminRouter.post('/courts', validate(createCourtSchema), createCourtHandler);
superAdminRouter.patch(
  '/courts/:id',
  validate(courtIdParamsSchema, 'params'),
  validate(updateCourtSchema),
  updateCourtHandler,
);
superAdminRouter.post(
  '/courts/:id/deactivate',
  validate(courtIdParamsSchema, 'params'),
  deactivateCourtHandler,
);
superAdminRouter.post(
  '/courts/:id/activate',
  validate(courtIdParamsSchema, 'params'),
  activateCourtHandler,
);

superAdminRouter.get(
  '/invitations',
  validate(listInvitationsQuerySchema, 'query'),
  listInvitationsHandler,
);
superAdminRouter.post('/invitations', validate(createInvitationSchema), createInvitationHandler);
superAdminRouter.post(
  '/invitations/:id/revoke',
  validate(invitationIdParamsSchema, 'params'),
  revokeInvitationHandler,
);

superAdminRouter.get(
  '/lawyers',
  validate(listLawyersQuerySchema, 'query'),
  listLawyersHandler,
);
superAdminRouter.patch(
  '/lawyers/:id/verify',
  validate(lawyerProfileIdParamsSchema, 'params'),
  validate(verifyLawyerSchema),
  verifyLawyerHandler,
);
