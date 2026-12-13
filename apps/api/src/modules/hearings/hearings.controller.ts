import type { NextFunction, Request, Response } from 'express';
import {
  createHearingSchema,
  hearingIdParamsSchema,
  listHearingsQuerySchema,
  updateHearingSchema,
} from './hearings.schemas.js';
import { createHearing, listHearings, updateHearing } from './hearings.service.js';

export async function createHearingHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = createHearingSchema.parse(req.body);
    const data = await createHearing(
      req.auth!.courtId!,
      req.auth!.id,
      body,
      req.correlationId,
    );
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function listHearingsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = listHearingsQuerySchema.parse(req.query);
    const result = await listHearings(req.auth!.courtId!, query);
    res.json({ data: result.data, meta: result.meta });
  } catch (err) {
    next(err);
  }
}

export async function updateHearingHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = hearingIdParamsSchema.parse(req.params);
    const body = updateHearingSchema.parse(req.body);
    const data = await updateHearing(
      req.auth!.courtId!,
      id,
      req.auth!.id,
      body,
      req.correlationId,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}
