import type { NextFunction, Request, Response } from 'express';
import { BadRequestError } from '../../utils/errors.js';
import {
  askJudgeCaseQuestion,
  compareJudgeCaseDocuments,
} from '../ai-gateway/judge-ai.service.js';
import type {
  EditSegmentInput,
  GenerateTranscriptSummaryInput,
  JudgeCompareInput,
  JudgeQaInput,
  ReviewSummaryInput,
  ReviewTranscriptInput,
} from '../transcripts/transcripts.schemas.js';
import {
  editTranscriptSegment,
  generateTranscriptSummary,
  getTranscriptWithSegments,
  retryTranscript,
  reviewSummary,
  reviewTranscript,
  streamHearingAudio,
  uploadHearingAudio,
} from '../transcripts/transcripts.service.js';
import type { ListJudgeCasesQuery, ListJudgeHearingsQuery } from './judge.schemas.js';
import {
  downloadJudgeDocument,
  getJudgeCaseDetail,
  getJudgeDashboard,
  getJudgeHearingDetail,
  listJudgeCases,
  listJudgeHearings,
} from './judge.service.js';

export async function judgeDashboardHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await getJudgeDashboard(req.auth!.courtId!, req.auth!.id);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function listJudgeCasesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await listJudgeCases(
      req.auth!.courtId!,
      req.auth!.id,
      req.query as unknown as ListJudgeCasesQuery,
    );
    res.json({ data: result.items, meta: result.meta });
  } catch (err) {
    next(err);
  }
}

export async function getJudgeCaseDetailHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await getJudgeCaseDetail(
      req.auth!.courtId!,
      req.auth!.id,
      String(req.params.id),
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function listJudgeHearingsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await listJudgeHearings(
      req.auth!.courtId!,
      req.auth!.id,
      req.query as unknown as ListJudgeHearingsQuery,
    );
    res.json({ data: result.items, meta: result.meta });
  } catch (err) {
    next(err);
  }
}

export async function getJudgeHearingDetailHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await getJudgeHearingDetail(
      req.auth!.courtId!,
      req.auth!.id,
      String(req.params.id),
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function downloadJudgeDocumentHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await downloadJudgeDocument(
      req.auth!.courtId!,
      req.auth!.id,
      String(req.params.id),
      req.correlationId,
    );
    res.setHeader('Content-Type', result.mimeType);
    res.setHeader('Content-Length', String(result.sizeBytes));
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    result.stream.on('error', (streamErr) => {
      if (!res.headersSent) {
        next(streamErr);
      } else {
        res.destroy(streamErr);
      }
    });
    result.stream.pipe(res);
  } catch (err) {
    next(err);
  }
}

export async function uploadHearingAudioHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.file) {
      throw new BadRequestError('Audio file is required');
    }
    const language = (req.body as { language?: 'en' | 'hi' } | undefined)?.language;
    const data = await uploadHearingAudio({
      courtId: req.auth!.courtId!,
      judgeId: req.auth!.id,
      hearingId: String(req.params.id),
      file: req.file,
      language,
      correlationId: req.correlationId,
    });
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function streamHearingAudioHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await streamHearingAudio({
      courtId: req.auth!.courtId!,
      judgeId: req.auth!.id,
      hearingId: String(req.params.id),
    });
    res.setHeader('Content-Type', result.mimeType);
    res.setHeader('Content-Length', String(result.sizeBytes));
    res.setHeader('Accept-Ranges', 'none');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    result.stream.on('error', (streamErr) => {
      if (!res.headersSent) {
        next(streamErr);
      } else {
        res.destroy(streamErr);
      }
    });
    result.stream.pipe(res);
  } catch (err) {
    next(err);
  }
}

export async function retryTranscriptHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await retryTranscript({
      courtId: req.auth!.courtId!,
      judgeId: req.auth!.id,
      transcriptId: String(req.params.id),
      correlationId: req.correlationId,
    });
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getTranscriptHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await getTranscriptWithSegments(
      req.auth!.courtId!,
      req.auth!.id,
      String(req.params.id),
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function editTranscriptSegmentHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await editTranscriptSegment({
      courtId: req.auth!.courtId!,
      judgeId: req.auth!.id,
      transcriptId: String(req.params.id),
      segmentId: String(req.params.segId),
      input: req.body as EditSegmentInput,
      correlationId: req.correlationId,
    });
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function reviewTranscriptHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await reviewTranscript({
      courtId: req.auth!.courtId!,
      judgeId: req.auth!.id,
      transcriptId: String(req.params.id),
      input: req.body as ReviewTranscriptInput,
      correlationId: req.correlationId,
    });
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function generateTranscriptSummaryHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await generateTranscriptSummary({
      courtId: req.auth!.courtId!,
      judgeId: req.auth!.id,
      transcriptId: String(req.params.id),
      input: req.body as GenerateTranscriptSummaryInput,
      correlationId: req.correlationId,
    });
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function reviewSummaryHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await reviewSummary({
      courtId: req.auth!.courtId!,
      judgeId: req.auth!.id,
      summaryId: String(req.params.id),
      input: req.body as ReviewSummaryInput,
      correlationId: req.correlationId,
    });
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function judgeCaseAiQaHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await askJudgeCaseQuestion({
      courtId: req.auth!.courtId!,
      judgeId: req.auth!.id,
      caseId: String(req.params.id),
      input: req.body as JudgeQaInput,
      correlationId: req.correlationId,
    });
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function judgeCaseAiCompareHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await compareJudgeCaseDocuments({
      courtId: req.auth!.courtId!,
      judgeId: req.auth!.id,
      caseId: String(req.params.id),
      input: req.body as JudgeCompareInput,
      correlationId: req.correlationId,
    });
    res.json({ data });
  } catch (err) {
    next(err);
  }
}
