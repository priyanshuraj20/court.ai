import { Router, type NextFunction, type Request, type Response } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { ForbiddenError } from '../../utils/errors.js';
import {
  assignCaseJudgeHandler,
  createCaseHandler,
  getCaseDetailHandler,
  listCasesHandler,
  listCourtJudgesHandler,
  staffDashboardHandler,
  updateCaseStatusHandler,
} from './cases.controller.js';
import {
  assignJudgeSchema,
  caseIdParamsSchema,
  createCaseSchema,
  listCasesQuerySchema,
  updateCaseStatusSchema,
} from './cases.schemas.js';

export function requireCourtStaffScope(req: Request, _res: Response, next: NextFunction): void {
  if (!req.auth?.courtId) {
    next(new ForbiddenError('Court Staff account is not bound to an active court'));
    return;
  }
  if (typeof req.query.courtId === 'string' || (req.body && typeof req.body.courtId === 'string')) {
    next(new ForbiddenError('Court scope cannot be overridden by client parameters'));
    return;
  }
  next();
}

export const staffRouter = Router();
staffRouter.use(requireAuth, requireRole('COURT_STAFF'), requireCourtStaffScope);
staffRouter.get('/dashboard', staffDashboardHandler);
staffRouter.get('/judges', listCourtJudgesHandler);

export const casesRouter = Router();
casesRouter.use(requireAuth, requireRole('COURT_STAFF'), requireCourtStaffScope);
casesRouter.get('/', validate(listCasesQuerySchema, 'query'), listCasesHandler);
casesRouter.post('/', validate(createCaseSchema), createCaseHandler);
casesRouter.get('/:id', validate(caseIdParamsSchema, 'params'), getCaseDetailHandler);
casesRouter.post(
  '/:id/status',
  validate(caseIdParamsSchema, 'params'),
  validate(updateCaseStatusSchema),
  updateCaseStatusHandler,
);
casesRouter.patch(
  '/:id/assign-judge',
  validate(caseIdParamsSchema, 'params'),
  validate(assignJudgeSchema),
  assignCaseJudgeHandler,
);
