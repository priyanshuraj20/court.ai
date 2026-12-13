import { Router, type NextFunction, type Request, type Response } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { ForbiddenError } from '../../utils/errors.js';
import {
  downloadJudgeDocumentHandler,
  getJudgeCaseDetailHandler,
  getJudgeHearingDetailHandler,
  judgeDashboardHandler,
  listJudgeCasesHandler,
  listJudgeHearingsHandler,
} from './judge.controller.js';
import {
  caseIdParamsSchema,
  documentIdParamsSchema,
  hearingIdParamsSchema,
  listJudgeCasesQuerySchema,
  listJudgeHearingsQuerySchema,
} from './judge.schemas.js';

export function requireJudgeCourtScope(req: Request, _res: Response, next: NextFunction): void {
  if (!req.auth?.courtId) {
    next(new ForbiddenError('Judge account is not bound to an active court'));
    return;
  }
  if (
    typeof req.query.courtId === 'string' ||
    (req.body && typeof req.body.courtId === 'string') ||
    typeof req.query.judgeId === 'string' ||
    (req.body && typeof req.body.judgeId === 'string')
  ) {
    next(new ForbiddenError('Court or Judge scope cannot be overridden by client parameters'));
    return;
  }
  next();
}

export const judgeRouter = Router();

judgeRouter.use(requireAuth, requireRole('JUDGE'), requireJudgeCourtScope);

judgeRouter.get('/dashboard', judgeDashboardHandler);
judgeRouter.get('/cases', validate(listJudgeCasesQuerySchema, 'query'), listJudgeCasesHandler);
judgeRouter.get('/cases/:id', validate(caseIdParamsSchema, 'params'), getJudgeCaseDetailHandler);
judgeRouter.get(
  '/documents/:id/download',
  validate(documentIdParamsSchema, 'params'),
  downloadJudgeDocumentHandler,
);
judgeRouter.get(
  '/hearings',
  validate(listJudgeHearingsQuerySchema, 'query'),
  listJudgeHearingsHandler,
);
judgeRouter.get(
  '/hearings/:id',
  validate(hearingIdParamsSchema, 'params'),
  getJudgeHearingDetailHandler,
);
