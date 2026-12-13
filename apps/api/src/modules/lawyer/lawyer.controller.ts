import type { DocumentType } from '@court-ai/shared-types';
import type { NextFunction, Request, Response } from 'express';
import { BadRequestError } from '../../utils/errors.js';
import {
  askLawyerQuestion,
  compareLawyerDocuments,
  deleteLawyerDocument,
  downloadLawyerDocument,
  extractLawyerDocument,
  getLawyerCaseDetail,
  getLawyerDashboard,
  getLawyerStatus,
  listLawyerCases,
  listLawyerDocuments,
  summarizeLawyerDocument,
  uploadLawyerDocument,
} from './lawyer.service.js';

export async function lawyerStatusHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await getLawyerStatus(req.auth!.id);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function lawyerDashboardHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await getLawyerDashboard(req.auth!.id);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function listLawyerCasesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const q = req.query as unknown as { page: number; pageSize: number; search?: string };
    const result = await listLawyerCases(req.auth!.id, q);
    res.json({ data: result.items, meta: result.meta });
  } catch (err) {
    next(err);
  }
}

export async function getLawyerCaseDetailHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await getLawyerCaseDetail(req.auth!.id, String(req.params.id));
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function listLawyerDocumentsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const q = req.query as unknown as { page: number; pageSize: number; caseId?: string };
    const result = await listLawyerDocuments(req.auth!.id, q);
    res.json({ data: result.items, meta: result.meta });
  } catch (err) {
    next(err);
  }
}

export async function uploadLawyerDocumentHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.file) {
      throw new BadRequestError('PDF file is required');
    }
    const body = req.body as { title: string; documentType: DocumentType; caseId?: string };
    const data = await uploadLawyerDocument({
      userId: req.auth!.id,
      title: body.title,
      documentType: body.documentType,
      caseId: body.caseId,
      file: req.file,
      correlationId: req.correlationId,
    });
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function downloadLawyerDocumentHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await downloadLawyerDocument(req.auth!.id, String(req.params.id));
    res.setHeader('Content-Type', result.mimeType);
    res.setHeader('Content-Length', String(result.sizeBytes));
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    result.stream.on('error', (err) => {
      if (!res.headersSent) next(err);
      else res.destroy(err);
    });
    result.stream.pipe(res);
  } catch (err) {
    next(err);
  }
}

export async function deleteLawyerDocumentHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await deleteLawyerDocument(
      req.auth!.id,
      String(req.params.id),
      req.correlationId,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function lawyerAiQaHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as { question: string; caseId?: string; documentIds?: string[] };
    const data = await askLawyerQuestion({
      userId: req.auth!.id,
      question: body.question,
      caseId: body.caseId,
      documentIds: body.documentIds,
      correlationId: req.correlationId,
    });
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function lawyerAiSummarizeHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as { documentId: string };
    const data = await summarizeLawyerDocument({
      userId: req.auth!.id,
      documentId: body.documentId,
      correlationId: req.correlationId,
    });
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function lawyerAiExtractHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as { documentId: string };
    const data = await extractLawyerDocument({
      userId: req.auth!.id,
      documentId: body.documentId,
      correlationId: req.correlationId,
    });
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function lawyerAiCompareHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as { documentIds: string[]; focusQuestion?: string };
    const data = await compareLawyerDocuments({
      userId: req.auth!.id,
      documentIds: body.documentIds,
      focusQuestion: body.focusQuestion,
      correlationId: paramsCorrelationId(req),
    });
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

function paramsCorrelationId(req: Request): string | undefined {
  return req.correlationId;
}
