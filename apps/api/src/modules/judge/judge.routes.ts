import { Router, type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { getEnv } from '../../config/env.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { ForbiddenError } from '../../utils/errors.js';
import {
  editSegmentSchema,
  generateTranscriptSummarySchema,
  judgeCompareSchema,
  judgeQaSchema,
  reviewSummarySchema,
  reviewTranscriptSchema,
  segmentParamsSchema,
  summaryIdParamsSchema,
  transcriptIdParamsSchema,
  uploadAudioBodySchema,
} from '../transcripts/transcripts.schemas.js';
import {
  downloadJudgeDocumentHandler,
  editTranscriptSegmentHandler,
  generateTranscriptSummaryHandler,
  getJudgeCaseDetailHandler,
  getJudgeHearingDetailHandler,
  getTranscriptHandler,
  judgeCaseAiCompareHandler,
  judgeCaseAiQaHandler,
  judgeDashboardHandler,
  listJudgeCasesHandler,
  listJudgeHearingsHandler,
  retryTranscriptHandler,
  reviewSummaryHandler,
  reviewTranscriptHandler,
  streamHearingAudioHandler,
  uploadHearingAudioHandler,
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

const audioUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: getEnv().MAX_AUDIO_UPLOAD_MB * 1024 * 1024,
    files: 1,
  },
});

export const judgeRouter = Router();

judgeRouter.use(requireAuth, requireRole('JUDGE'), requireJudgeCourtScope);

judgeRouter.get('/dashboard', judgeDashboardHandler);
judgeRouter.get('/cases', validate(listJudgeCasesQuerySchema, 'query'), listJudgeCasesHandler);
judgeRouter.get('/cases/:id', validate(caseIdParamsSchema, 'params'), getJudgeCaseDetailHandler);
judgeRouter.post(
  '/cases/:id/ai/qa',
  validate(caseIdParamsSchema, 'params'),
  validate(judgeQaSchema),
  judgeCaseAiQaHandler,
);
judgeRouter.post(
  '/cases/:id/ai/compare',
  validate(caseIdParamsSchema, 'params'),
  validate(judgeCompareSchema),
  judgeCaseAiCompareHandler,
);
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
judgeRouter.post(
  '/hearings/:id/audio',
  validate(hearingIdParamsSchema, 'params'),
  audioUpload.single('file'),
  validate(uploadAudioBodySchema),
  uploadHearingAudioHandler,
);
judgeRouter.get(
  '/hearings/:id/audio-stream',
  validate(hearingIdParamsSchema, 'params'),
  streamHearingAudioHandler,
);
judgeRouter.get(
  '/transcripts/:id',
  validate(transcriptIdParamsSchema, 'params'),
  getTranscriptHandler,
);
judgeRouter.post(
  '/transcripts/:id/retry',
  validate(transcriptIdParamsSchema, 'params'),
  retryTranscriptHandler,
);
judgeRouter.patch(
  '/transcripts/:id/segments/:segId',
  validate(segmentParamsSchema, 'params'),
  validate(editSegmentSchema),
  editTranscriptSegmentHandler,
);
judgeRouter.post(
  '/transcripts/:id/review',
  validate(transcriptIdParamsSchema, 'params'),
  validate(reviewTranscriptSchema),
  reviewTranscriptHandler,
);
judgeRouter.post(
  '/transcripts/:id/summary',
  validate(transcriptIdParamsSchema, 'params'),
  validate(generateTranscriptSummarySchema),
  generateTranscriptSummaryHandler,
);
judgeRouter.patch(
  '/summaries/:id/review',
  validate(summaryIdParamsSchema, 'params'),
  validate(reviewSummarySchema),
  reviewSummaryHandler,
);
