import { Router } from 'express';
import multer from 'multer';
import { getEnv } from '../../config/env.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { requireCourtStaffScope } from '../cases/cases.routes.js';
import {
  downloadDocumentHandler,
  getDocumentStatusHandler,
  listCaseDocumentsHandler,
  retryDocumentHandler,
  uploadCaseDocumentHandler,
} from './documents.controller.js';
import {
  caseDocumentsParamsSchema,
  documentIdParamsSchema,
  uploadDocumentBodySchema,
} from './documents.schemas.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: getEnv().MAX_UPLOAD_MB * 1024 * 1024,
    files: 1,
  },
});

export const caseDocumentsRouter = Router({ mergeParams: true });
caseDocumentsRouter.use(requireAuth, requireRole('COURT_STAFF'), requireCourtStaffScope);
caseDocumentsRouter.get(
  '/',
  validate(caseDocumentsParamsSchema, 'params'),
  listCaseDocumentsHandler,
);
caseDocumentsRouter.post(
  '/',
  validate(caseDocumentsParamsSchema, 'params'),
  upload.single('file'),
  validate(uploadDocumentBodySchema),
  uploadCaseDocumentHandler,
);

export const documentsRouter = Router();
documentsRouter.use(requireAuth, requireRole('COURT_STAFF'), requireCourtStaffScope);
documentsRouter.get(
  '/:id/status',
  validate(documentIdParamsSchema, 'params'),
  getDocumentStatusHandler,
);
documentsRouter.post(
  '/:id/retry',
  validate(documentIdParamsSchema, 'params'),
  retryDocumentHandler,
);
documentsRouter.get(
  '/:id/download',
  validate(documentIdParamsSchema, 'params'),
  downloadDocumentHandler,
);
