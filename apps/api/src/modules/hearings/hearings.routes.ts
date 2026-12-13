import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { requireCourtStaffScope } from '../cases/cases.routes.js';
import {
  createHearingHandler,
  listHearingsHandler,
  updateHearingHandler,
} from './hearings.controller.js';
import {
  createHearingSchema,
  hearingIdParamsSchema,
  listHearingsQuerySchema,
  updateHearingSchema,
} from './hearings.schemas.js';

export const hearingsRouter = Router();

hearingsRouter.use(requireAuth, requireRole('COURT_STAFF'), requireCourtStaffScope);

hearingsRouter.get('/', validate(listHearingsQuerySchema, 'query'), listHearingsHandler);
hearingsRouter.post('/', validate(createHearingSchema), createHearingHandler);
hearingsRouter.patch(
  '/:id',
  validate(hearingIdParamsSchema, 'params'),
  validate(updateHearingSchema),
  updateHearingHandler,
);
