import type { NextFunction, Request, Response } from 'express';
import {
  assignJudgeSchema,
  caseIdParamsSchema,
  createCaseSchema,
  grantAccessParamsSchema,
  grantLawyerAccessSchema,
  listCasesQuerySchema,
  updateCaseStatusSchema,
} from './cases.schemas.js';
import {
  assignCaseJudge,
  createCase,
  getCaseDetail,
  getStaffDashboard,
  grantCaseLawyerAccess,
  listApprovedLawyers,
  listCaseAccessGrants,
  listCases,
  listCourtJudges,
  revokeCaseAccessGrant,
  updateCaseStatus,
} from './cases.service.js';

export async function staffDashboardHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await getStaffDashboard(req.auth!.courtId!);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function listApprovedLawyersHandler(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await listApprovedLawyers();
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function listCaseAccessGrantsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = caseIdParamsSchema.parse(req.params);
    const data = await listCaseAccessGrants(req.auth!.courtId!, id);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function grantCaseLawyerAccessHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = caseIdParamsSchema.parse(req.params);
    const body = grantLawyerAccessSchema.parse(req.body);
    const data = await grantCaseLawyerAccess(
      req.auth!.courtId!,
      id,
      req.auth!.id,
      body,
      req.correlationId,
    );
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function revokeCaseAccessGrantHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id, grantId } = grantAccessParamsSchema.parse(req.params);
    const data = await revokeCaseAccessGrant(
      req.auth!.courtId!,
      id,
      grantId,
      req.auth!.id,
      req.correlationId,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function listCourtJudgesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await listCourtJudges(req.auth!.courtId!);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function createCaseHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = createCaseSchema.parse(req.body);
    const idempotencyKey =
      typeof req.headers['idempotency-key'] === 'string'
        ? req.headers['idempotency-key'].trim()
        : undefined;
    const result = await createCase(
      req.auth!.courtId!,
      req.auth!.id,
      body,
      idempotencyKey,
      req.correlationId,
    );
    res.status(result.statusCode).json({ data: result.caseRecord });
  } catch (err) {
    next(err);
  }
}

export async function listCasesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = listCasesQuerySchema.parse(req.query);
    const result = await listCases(req.auth!.courtId!, query);
    res.json({ data: result.data, meta: result.meta });
  } catch (err) {
    next(err);
  }
}

export async function getCaseDetailHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = caseIdParamsSchema.parse(req.params);
    const data = await getCaseDetail(req.auth!.courtId!, id);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function updateCaseStatusHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = caseIdParamsSchema.parse(req.params);
    const body = updateCaseStatusSchema.parse(req.body);
    const data = await updateCaseStatus(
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

export async function assignCaseJudgeHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = caseIdParamsSchema.parse(req.params);
    const { judgeId } = assignJudgeSchema.parse(req.body);
    const data = await assignCaseJudge(
      req.auth!.courtId!,
      id,
      req.auth!.id,
      judgeId,
      req.correlationId,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}
