import type { NextFunction, Request, Response } from 'express';
import { publicCaseIdParamsSchema, publicCaseListQuerySchema } from './public.schemas.js';
import { getPublicCaseDetail, listPublicCourts, searchPublicCases } from './public.service.js';

export async function listPublicCourtsHandler(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await listPublicCourts();
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function searchPublicCasesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = publicCaseListQuerySchema.parse(req.query);
    const result = await searchPublicCases(query);
    res.json({ data: result.data, meta: result.meta });
  } catch (err) {
    next(err);
  }
}

export async function getPublicCaseDetailHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = publicCaseIdParamsSchema.parse(req.params);
    const data = await getPublicCaseDetail(id);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}
