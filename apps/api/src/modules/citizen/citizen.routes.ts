import { Router } from 'express';
import multer from 'multer';
import { getEnv } from '../../config/env.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  deleteCitizenDocumentHandler,
  downloadCitizenDocumentHandler,
  explainOrderHandler,
  getCitizenConversationHandler,
  listCitizenConversationsHandler,
  listCitizenDocumentsHandler,
  listTrackedCasesHandler,
  sendCitizenAssistantMessageHandler,
  trackCaseHandler,
  untrackCaseHandler,
  updatePreferencesHandler,
  uploadCitizenDocumentHandler,
} from './citizen.controller.js';
import {
  citizenAssistantSchema,
  explainOrderSchema,
  trackCaseSchema,
  updatePreferencesSchema,
} from './citizen.schemas.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: getEnv().MAX_UPLOAD_MB * 1024 * 1024,
    files: 1,
  },
});

export const citizenRouter = Router();

citizenRouter.use(requireAuth, requireRole('CITIZEN'));

citizenRouter.get('/tracked-cases', listTrackedCasesHandler);
citizenRouter.post('/tracked-cases', validate(trackCaseSchema), trackCaseHandler);
citizenRouter.delete('/tracked-cases/:caseId', untrackCaseHandler);
citizenRouter.patch('/preferences', validate(updatePreferencesSchema), updatePreferencesHandler);

citizenRouter.get('/documents', listCitizenDocumentsHandler);
citizenRouter.post('/documents', upload.single('file'), uploadCitizenDocumentHandler);
citizenRouter.get('/documents/:id/download', downloadCitizenDocumentHandler);
citizenRouter.delete('/documents/:id', deleteCitizenDocumentHandler);

citizenRouter.post('/orders/explain', validate(explainOrderSchema), explainOrderHandler);

citizenRouter.get('/assistant/conversations', listCitizenConversationsHandler);
citizenRouter.get('/assistant/conversations/:id', getCitizenConversationHandler);
citizenRouter.post(
  '/assistant/messages',
  validate(citizenAssistantSchema),
  sendCitizenAssistantMessageHandler,
);
