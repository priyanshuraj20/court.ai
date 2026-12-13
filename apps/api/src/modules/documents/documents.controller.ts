import type { NextFunction, Request, Response } from 'express';
import { BadRequestError } from '../../utils/errors.js';
import {
  caseDocumentsParamsSchema,
  documentIdParamsSchema,
  uploadDocumentBodySchema,
} from './documents.schemas.js';
import {
  getAuthorizedDocumentDownload,
  getDocumentStatus,
  listCaseDocuments,
  retryDocumentIngestion,
  uploadCaseDocument,
} from './documents.service.js';

export async function uploadCaseDocumentHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { caseId } = caseDocumentsParamsSchema.parse(req.params);
    const body = uploadDocumentBodySchema.parse(req.body);
    if (!req.file) {
      throw new BadRequestError('A PDF file must be attached under the "file" field');
    }

    const doc = await uploadCaseDocument({
      courtId: req.auth!.courtId!,
      caseId,
      actorId: req.auth!.id,
      input: body,
      file: req.file,
      correlationId: req.correlationId,
    });
    res.status(201).json({ data: doc });
  } catch (err) {
    next(err);
  }
}

export async function listCaseDocumentsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { caseId } = caseDocumentsParamsSchema.parse(req.params);
    const docs = await listCaseDocuments(req.auth!.courtId!, caseId);
    res.json({ data: docs });
  } catch (err) {
    next(err);
  }
}

export async function getDocumentStatusHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = documentIdParamsSchema.parse(req.params);
    const doc = await getDocumentStatus(req.auth!.courtId!, id);
    res.json({ data: doc });
  } catch (err) {
    next(err);
  }
}

export async function retryDocumentHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = documentIdParamsSchema.parse(req.params);
    const doc = await retryDocumentIngestion(
      req.auth!.courtId!,
      id,
      req.auth!.id,
      req.correlationId,
    );
    res.json({ data: doc });
  } catch (err) {
    next(err);
  }
}

export async function downloadDocumentHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = documentIdParamsSchema.parse(req.params);
    const file = await getAuthorizedDocumentDownload(req.auth!.courtId!, id);
    const safeFilename = file.title.replace(/[^A-Za-z0-9._-]/g, '_') + '.pdf';

    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    file.stream.on('error', (err) => next(err));
    file.stream.pipe(res);
  } catch (err) {
    next(err);
  }
}
