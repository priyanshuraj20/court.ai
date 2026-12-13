import type { NextFunction, Request, Response } from 'express';
import { BadRequestError } from '../../utils/errors.js';
import {
  caseIdParamsSchema,
  citizenAssistantSchema,
  conversationIdParamsSchema,
  docIdParamsSchema,
  explainOrderSchema,
  trackCaseSchema,
  updatePreferencesSchema,
  uploadCitizenDocSchema,
} from './citizen.schemas.js';
import {
  deleteCitizenDocument,
  downloadCitizenDocument,
  explainOrderForCitizen,
  getCitizenConversation,
  listCitizenConversations,
  listCitizenDocuments,
  listTrackedCases,
  sendCitizenAssistantMessage,
  trackPublicCase,
  untrackPublicCase,
  updateCitizenPreferences,
  uploadCitizenDocument,
} from './citizen.service.js';

export async function listTrackedCasesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await listTrackedCases(req.auth!.id);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function trackCaseHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = trackCaseSchema.parse(req.body);
    const data = await trackPublicCase(req.auth!.id, body, req.correlationId);
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function untrackCaseHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { caseId } = caseIdParamsSchema.parse(req.params);
    await untrackPublicCase(req.auth!.id, caseId, req.correlationId);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export async function updatePreferencesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = updatePreferencesSchema.parse(req.body);
    const data = await updateCitizenPreferences(req.auth!.id, body);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function listCitizenDocumentsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await listCitizenDocuments(req.auth!.id);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function uploadCitizenDocumentHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.file) {
      throw new BadRequestError('A PDF file is required.');
    }
    const body = uploadCitizenDocSchema.parse(req.body);
    const data = await uploadCitizenDocument(req.auth!.id, req.file, body, req.correlationId);
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function downloadCitizenDocumentHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = docIdParamsSchema.parse(req.params);
    const { stream, filename, mimeType, sizeBytes } = await downloadCitizenDocument(req.auth!.id, id);
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Length', String(sizeBytes));
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    stream.pipe(res);
  } catch (err) {
    next(err);
  }
}

export async function deleteCitizenDocumentHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = docIdParamsSchema.parse(req.params);
    await deleteCitizenDocument(req.auth!.id, id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export async function explainOrderHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = explainOrderSchema.parse(req.body);
    const data = await explainOrderForCitizen(req.auth!.id, body, req.correlationId);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function listCitizenConversationsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await listCitizenConversations(req.auth!.id);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getCitizenConversationHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = conversationIdParamsSchema.parse(req.params);
    const data = await getCitizenConversation(req.auth!.id, id);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function sendCitizenAssistantMessageHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = citizenAssistantSchema.parse(req.body);
    const data = await sendCitizenAssistantMessage(req.auth!.id, body, req.correlationId);
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}
