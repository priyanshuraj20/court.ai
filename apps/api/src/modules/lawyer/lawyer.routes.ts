import { Router, type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { prisma } from '../../config/db.js';
import { getEnv } from '../../config/env.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { ForbiddenError } from '../../utils/errors.js';
import {
  deleteLawyerDocumentHandler,
  downloadLawyerDocumentHandler,
  getLawyerCaseDetailHandler,
  lawyerAiCompareHandler,
  lawyerAiExtractHandler,
  lawyerAiQaHandler,
  lawyerAiSummarizeHandler,
  lawyerDashboardHandler,
  lawyerStatusHandler,
  listLawyerCasesHandler,
  listLawyerDocumentsHandler,
  uploadLawyerDocumentHandler,
} from './lawyer.controller.js';
import {
  lawyerCaseIdParamsSchema,
  lawyerCompareSchema,
  lawyerDocActionSchema,
  lawyerDocIdParamsSchema,
  lawyerQaSchema,
  listLawyerCasesQuerySchema,
  listLawyerDocsQuerySchema,
  uploadLawyerDocSchema,
} from './lawyer.schemas.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: getEnv().MAX_UPLOAD_MB * 1024 * 1024,
    files: 1,
  },
});

export async function requireApprovedLawyer(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const profile = await prisma.lawyerProfile.findUnique({
      where: { userId: req.auth!.id },
      select: { verificationStatus: true },
    });
    if (!profile || profile.verificationStatus !== 'approved') {
      next(new ForbiddenError('Lawyer account is pending Super Admin verification or was rejected.'));
      return;
    }
    next();
  } catch (err) {
    next(err);
  }
}

export const lawyerRouter = Router();

lawyerRouter.use(requireAuth, requireRole('LAWYER'));
lawyerRouter.get('/status', lawyerStatusHandler);

lawyerRouter.use(requireApprovedLawyer);
lawyerRouter.get('/dashboard', lawyerDashboardHandler);
lawyerRouter.get('/cases', validate(listLawyerCasesQuerySchema, 'query'), listLawyerCasesHandler);
lawyerRouter.get('/cases/:id', validate(lawyerCaseIdParamsSchema, 'params'), getLawyerCaseDetailHandler);
lawyerRouter.get(
  '/documents',
  validate(listLawyerDocsQuerySchema, 'query'),
  listLawyerDocumentsHandler,
);
lawyerRouter.post(
  '/documents',
  upload.single('file'),
  validate(uploadLawyerDocSchema),
  uploadLawyerDocumentHandler,
);
lawyerRouter.get(
  '/documents/:id/download',
  validate(lawyerDocIdParamsSchema, 'params'),
  downloadLawyerDocumentHandler,
);
lawyerRouter.delete(
  '/documents/:id',
  validate(lawyerDocIdParamsSchema, 'params'),
  deleteLawyerDocumentHandler,
);
lawyerRouter.post('/ai/qa', validate(lawyerQaSchema), lawyerAiQaHandler);
lawyerRouter.post('/ai/summarize', validate(lawyerDocActionSchema), lawyerAiSummarizeHandler);
lawyerRouter.post('/ai/extract', validate(lawyerDocActionSchema), lawyerAiExtractHandler);
lawyerRouter.post('/ai/compare', validate(lawyerCompareSchema), lawyerAiCompareHandler);
