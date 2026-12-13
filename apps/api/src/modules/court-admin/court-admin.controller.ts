import type { NextFunction, Request, Response } from 'express';
import type { EntityStatus, LicenseRole, LicenseStatus } from '@court-ai/shared-types';
import { listAuditLogs } from '../audit/audit.service.js';
import type { CreateLicenseInput } from './court-admin.schemas.js';
import * as courtAdminService from './court-admin.service.js';
import * as licensesService from './licenses.service.js';

export async function dashboardHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await courtAdminService.getCourtAdminDashboard(req.auth!.courtId!);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function listLicensesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = req.query as unknown as {
      page: number;
      pageSize: number;
      role?: LicenseRole;
      status?: LicenseStatus;
      search?: string;
    };
    const { items, meta } = await licensesService.listLicenses(req.auth!.courtId!, query);
    res.json({ data: items, meta });
  } catch (err) {
    next(err);
  }
}

export async function createLicenseHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await licensesService.createLicense(
      req.auth!.courtId!,
      req.body as CreateLicenseInput,
      req.auth!.id,
      req.correlationId,
    );
    res.status(201).json({ data: result });
  } catch (err) {
    next(err);
  }
}

export async function revokeLicenseHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const license = await licensesService.revokeLicense(
      req.auth!.courtId!,
      String(req.params.id),
      req.auth!.id,
      req.correlationId,
    );
    res.json({ data: license });
  } catch (err) {
    next(err);
  }
}

export async function listCourtUsersHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = req.query as unknown as {
      page: number;
      pageSize: number;
      role?: LicenseRole;
      status?: EntityStatus;
      search?: string;
    };
    const { items, meta } = await courtAdminService.listCourtUsers(req.auth!.courtId!, query);
    res.json({ data: items, meta });
  } catch (err) {
    next(err);
  }
}

export async function activateCourtUserHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const user = await courtAdminService.setCourtUserStatus(
      req.auth!.courtId!,
      String(req.params.id),
      'active',
      req.auth!.id,
      req.correlationId,
    );
    res.json({ data: user });
  } catch (err) {
    next(err);
  }
}

export async function deactivateCourtUserHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const user = await courtAdminService.setCourtUserStatus(
      req.auth!.courtId!,
      String(req.params.id),
      'inactive',
      req.auth!.id,
      req.correlationId,
    );
    res.json({ data: user });
  } catch (err) {
    next(err);
  }
}

export async function courtAuditLogsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = req.query as unknown as {
      page: number;
      pageSize: number;
      action?: string;
      targetType?: string;
      fromDate?: Date;
      toDate?: Date;
    };
    const { items, meta } = await listAuditLogs({
      ...query,
      courtId: req.auth!.courtId!,
    });
    res.json({ data: items, meta });
  } catch (err) {
    next(err);
  }
}
