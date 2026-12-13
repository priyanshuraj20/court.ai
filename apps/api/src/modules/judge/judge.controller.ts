import type { NextFunction, Request, Response } from 'express';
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
