import type { NextFunction, Request, Response } from 'express';
import type {
  CreateCourtInput,
  CreateInvitationInput,
  UpdateCourtInput,
  VerifyLawyerInput,
} from './courts.schemas.js';
import * as courtsService from './courts.service.js';
import * as invitationsService from './invitations.service.js';

export async function dashboardHandler(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await courtsService.getSuperAdminDashboard();
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function listCourtsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const query = req.query as unknown as {
      page: number;
      pageSize: number;
      search?: string;
      status?: 'active' | 'inactive';
    };
    const { items, meta } = await courtsService.listCourts(query);
    res.json({ data: items, meta });
  } catch (err) {
    next(err);
  }
}

export async function createCourtHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const court = await courtsService.createCourt(
      req.body as CreateCourtInput,
      req.auth!.id,
      req.correlationId,
    );
    res.status(201).json({ data: court });
  } catch (err) {
    next(err);
  }
}

export async function updateCourtHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const court = await courtsService.updateCourt(
      String(req.params.id),
      req.body as UpdateCourtInput,
      req.auth!.id,
      req.correlationId,
    );
    res.json({ data: court });
  } catch (err) {
    next(err);
  }
}

export async function deactivateCourtHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const court = await courtsService.deactivateCourt(
      String(req.params.id),
      req.auth!.id,
      req.correlationId,
    );
    res.json({ data: court });
  } catch (err) {
    next(err);
  }
}

export async function activateCourtHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const court = await courtsService.activateCourt(
      String(req.params.id),
      req.auth!.id,
      req.correlationId,
    );
    res.json({ data: court });
  } catch (err) {
    next(err);
  }
}

export async function createInvitationHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await invitationsService.createCourtAdminInvitation(
      req.body as CreateInvitationInput,
      req.auth!.id,
      req.correlationId,
    );
    res.status(201).json({ data: result });
  } catch (err) {
    next(err);
  }
}

export async function listInvitationsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = req.query as unknown as { page: number; pageSize: number; courtId?: string };
    const { items, meta } = await invitationsService.listCourtInvitations(query);
    res.json({ data: items, meta });
  } catch (err) {
    next(err);
  }
}

export async function revokeInvitationHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const invitation = await invitationsService.revokeCourtInvitation(
      String(req.params.id),
      req.auth!.id,
      req.correlationId,
    );
    res.json({ data: invitation });
  } catch (err) {
    next(err);
  }
}

export async function listLawyersHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = req.query as unknown as {
      page: number;
      pageSize: number;
      status?: 'pending' | 'approved' | 'rejected';
      search?: string;
    };
    const { items, meta } = await courtsService.listLawyers(query);
    res.json({ data: items, meta });
  } catch (err) {
    next(err);
  }
}

export async function verifyLawyerHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await courtsService.verifyLawyer(
      String(req.params.id),
      req.body as VerifyLawyerInput,
      req.auth!.id,
      req.correlationId,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}
