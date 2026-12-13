import type {
  CaseAccessGrantDTO,
  CaseDTO,
  CaseDetailDTO,
  CaseEventDTO,
  CasePartiesDTO,
  DocumentDTO,
  HearingDTO,
  JudgeOptionDTO,
  LawyerProfileDTO,
  PaginationMeta,
  StaffDashboardDTO,
} from '@court-ai/shared-types';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { prisma } from '../../config/db.js';
import { BadRequestError, ConflictError, NotFoundError } from '../../utils/errors.js';
import { recordAudit } from '../audit/audit.service.js';
import { dispatchPublicCaseNotifications } from '../notifications/notifications.service.js';
import type {
  CreateCaseInput,
  GrantLawyerAccessInput,
  ListCasesQuery,
  UpdateCaseStatusInput,
} from './cases.schemas.js';
import { isValidCaseTransition } from './cases.state-machine.js';

export function mapCase(row: {
  id: string;
  courtId: string;
  caseNumber: string;
  year: number;
  caseType: CaseDTO['caseType'];
  title: string;
  status: CaseDTO['status'];
  filingDate: Date;
  assignedJudgeId: string | null;
  assignedJudge?: { name: string } | null;
  visibility: CaseDTO['visibility'];
  partiesJson: unknown;
  publicPartiesSummary: string | null;
  isDemoData: boolean;
  sourceLabel: string | null;
  createdAt: Date;
  updatedAt: Date;
}): CaseDTO {
  return {
    id: row.id,
    courtId: row.courtId,
    caseNumber: row.caseNumber,
    year: row.year,
    caseType: row.caseType,
    title: row.title,
    status: row.status,
    filingDate: row.filingDate.toISOString().slice(0, 10),
    assignedJudgeId: row.assignedJudgeId,
    assignedJudgeName: row.assignedJudge?.name ?? null,
    visibility: row.visibility,
    parties: row.partiesJson as CasePartiesDTO,
    publicPartiesSummary: row.publicPartiesSummary,
    isDemoData: row.isDemoData,
    sourceLabel: row.sourceLabel,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapHearing(row: {
  id: string;
  caseId: string;
  judgeId: string;
  scheduledAt: Date;
  courtroom: string;
  purpose: string;
  status: HearingDTO['status'];
  rescheduledFromId: string | null;
  visibility: HearingDTO['visibility'];
  createdAt: Date;
  updatedAt: Date;
  caseRecord: { caseNumber: string; title: string };
  judge: { name: string };
}): HearingDTO {
  return {
    id: row.id,
    caseId: row.caseId,
    caseNumber: row.caseRecord.caseNumber,
    caseTitle: row.caseRecord.title,
    judgeId: row.judgeId,
    judgeName: row.judge.name,
    scheduledAt: row.scheduledAt.toISOString(),
    courtroom: row.courtroom,
    purpose: row.purpose,
    status: row.status,
    rescheduledFromId: row.rescheduledFromId,
    visibility: row.visibility,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapDocument(row: {
  id: string;
  caseId: string | null;
  courtId: string | null;
  ownerId: string;
  title: string;
  documentType: DocumentDTO['documentType'];
  mimeType: string;
  sizeBytes: number;
  checksumSha256: string;
  pageCount: number | null;
  visibility: DocumentDTO['visibility'];
  status: DocumentDTO['status'];
  extractionVersion: number;
  attemptCount: number;
  errorCategory: string | null;
  errorMessageSafe: string | null;
  isDemoData: boolean;
  createdAt: Date;
  updatedAt: Date;
}): DocumentDTO {
  return {
    id: row.id,
    caseId: row.caseId,
    courtId: row.courtId,
    ownerId: row.ownerId,
    title: row.title,
    documentType: row.documentType,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    checksumSha256: row.checksumSha256,
    pageCount: row.pageCount,
    visibility: row.visibility,
    status: row.status,
    extractionVersion: row.extractionVersion,
    attemptCount: row.attemptCount,
    errorCategory: row.errorCategory,
    errorMessageSafe: row.errorMessageSafe,
    isDemoData: row.isDemoData,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function assertActiveCourtJudge(
  tx: Prisma.TransactionClient,
  courtId: string,
  judgeId: string,
): Promise<{ id: string; name: string }> {
  const roleRow = await tx.userCourtRole.findFirst({
    where: {
      courtId,
      userId: judgeId,
      role: 'JUDGE',
      status: 'active',
      user: { status: 'active' },
    },
    include: { user: { select: { id: true, name: true } } },
  });
  if (!roleRow) {
    throw new BadRequestError('Selected Judge is not active in this court');
  }
  return roleRow.user;
}

export async function getStaffDashboard(courtId: string): Promise<StaffDashboardDTO> {
  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);

  const [
    court,
    totalCases,
    activeCases,
    pendingScrutinyCases,
    todayHearings,
    upcomingHearings,
    pendingOrFailedDocuments,
    todayHearingsList,
    upcomingHearingsList,
    recentCases,
    pendingDocuments,
  ] = await Promise.all([
    prisma.court.findUnique({ where: { id: courtId } }),
    prisma.case.count({ where: { courtId } }),
    prisma.case.count({ where: { courtId, status: { not: 'disposed' } } }),
    prisma.case.count({ where: { courtId, status: { in: ['filed', 'scrutiny'] } } }),
    prisma.hearing.count({
      where: {
        courtId,
        status: 'scheduled',
        scheduledAt: { gte: startOfToday, lte: endOfToday },
      },
    }),
    prisma.hearing.count({
      where: {
        courtId,
        status: 'scheduled',
        scheduledAt: { gt: endOfToday },
      },
    }),
    prisma.document.count({
      where: {
        courtId,
        deletedAt: null,
        status: { in: ['uploaded', 'queued', 'processing', 'failed'] },
      },
    }),
    prisma.hearing.findMany({
      where: {
        courtId,
        status: 'scheduled',
        scheduledAt: { gte: startOfToday, lte: endOfToday },
      },
      include: {
        caseRecord: { select: { caseNumber: true, title: true } },
        judge: { select: { name: true } },
      },
      orderBy: { scheduledAt: 'asc' },
      take: 10,
    }),
    prisma.hearing.findMany({
      where: {
        courtId,
        status: 'scheduled',
        scheduledAt: { gt: endOfToday },
      },
      include: {
        caseRecord: { select: { caseNumber: true, title: true } },
        judge: { select: { name: true } },
      },
      orderBy: { scheduledAt: 'asc' },
      take: 10,
    }),
    prisma.case.findMany({
      where: { courtId },
      include: { assignedJudge: { select: { name: true } } },
      orderBy: { updatedAt: 'desc' },
      take: 5,
    }),
    prisma.document.findMany({
      where: {
        courtId,
        deletedAt: null,
        status: { in: ['uploaded', 'queued', 'processing', 'failed'] },
      },
      orderBy: { updatedAt: 'desc' },
      take: 5,
    }),
  ]);

  if (!court) {
    throw new NotFoundError('Assigned court not found');
  }

  return {
    court: {
      id: court.id,
      name: court.name,
      code: court.code,
      location: court.location,
      status: court.status,
    },
    counts: {
      totalCases,
      activeCases,
      pendingScrutinyCases,
      todayHearings,
      upcomingHearings,
      pendingOrFailedDocuments,
    },
    todayHearingsList: todayHearingsList.map(mapHearing),
    upcomingHearingsList: upcomingHearingsList.map(mapHearing),
    recentCases: recentCases.map(mapCase),
    pendingDocuments: pendingDocuments.map(mapDocument),
  };
}

export async function listCourtJudges(courtId: string): Promise<JudgeOptionDTO[]> {
  const rows = await prisma.userCourtRole.findMany({
    where: {
      courtId,
      role: 'JUDGE',
      status: 'active',
      user: { status: 'active' },
    },
    include: { user: { select: { id: true, name: true, email: true } } },
    orderBy: { user: { name: 'asc' } },
  });
  return rows.map((r) => r.user);
}

export async function createCase(
  courtId: string,
  actorId: string,
  input: CreateCaseInput,
  idempotencyKey?: string,
  correlationId?: string,
): Promise<{ caseRecord: CaseDTO; replayed: boolean; statusCode: number }> {
  const endpoint = 'POST:/api/v1/cases';

  return prisma.$transaction(async (tx) => {
    if (idempotencyKey) {
      const existingKey = await tx.httpIdempotencyKey.findUnique({
        where: {
          key_userId_endpoint: { key: idempotencyKey, userId: actorId, endpoint },
        },
      });
      if (existingKey && existingKey.expiresAt > new Date()) {
        return {
          caseRecord: existingKey.responseBodyJson as unknown as CaseDTO,
          replayed: true,
          statusCode: existingKey.responseStatus,
        };
      }
    }

    const court = await tx.court.findUnique({
      where: { id: courtId },
      select: { id: true, code: true, status: true },
    });
    if (!court || court.status !== 'active') {
      throw new NotFoundError('Active court not found');
    }

    if (input.assignedJudgeId) {
      await assertActiveCourtJudge(tx, courtId, input.assignedJudgeId);
    }

    let caseNumber = input.caseNumber?.trim().toUpperCase();
    if (!caseNumber) {
      const seqId = randomUUID();
      const seqRows = await tx.$queryRaw<Array<{ last_seq: number }>>`
        INSERT INTO "case_sequences" ("id", "court_id", "case_type", "year", "last_seq")
        VALUES (${seqId}::uuid, ${courtId}::uuid, ${input.caseType}::"CaseType", ${input.year}, 1)
        ON CONFLICT ("court_id", "case_type", "year")
        DO UPDATE SET "last_seq" = "case_sequences"."last_seq" + 1
        RETURNING "last_seq"
      `;
      const seq = seqRows[0]?.last_seq ?? 1;
      caseNumber = `${court.code.toUpperCase()}/${input.caseType}/${input.year}/${String(seq).padStart(5, '0')}`;
    }

    let created;
    try {
      created = await tx.case.create({
        data: {
          courtId,
          caseNumber,
          year: input.year,
          caseType: input.caseType,
          title: input.title,
          status: 'filed',
          filingDate: new Date(`${input.filingDate}T00:00:00.000Z`),
          assignedJudgeId: input.assignedJudgeId ?? null,
          visibility: input.visibility,
          partiesJson: input.parties,
          publicPartiesSummary: input.publicPartiesSummary ?? null,
          createdBy: actorId,
        },
        include: { assignedJudge: { select: { name: true } } },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictError('A case with this case number, type, and year already exists');
      }
      throw err;
    }

    if (input.assignedJudgeId) {
      await tx.caseAccessGrant.create({
        data: {
          caseId: created.id,
          userId: input.assignedJudgeId,
          accessType: 'judge_assignment',
          grantedBy: actorId,
        },
      });
    }

    await tx.caseEvent.create({
      data: {
        caseId: created.id,
        eventType: 'CASE_REGISTERED',
        actorId,
        visibility: input.visibility === 'public' ? 'public' : 'internal',
        detailsJson: {
          caseNumber: created.caseNumber,
          caseType: created.caseType,
          year: created.year,
          assignedJudgeId: created.assignedJudgeId,
        },
      },
    });

    await recordAudit(
      {
        actorId,
        courtId,
        action: 'CASE_REGISTERED',
        targetType: 'case',
        targetId: created.id,
        correlationId,
        metadata: { caseNumber: created.caseNumber, caseType: created.caseType },
      },
      tx,
    );

    const dto = mapCase(created);

    if (idempotencyKey) {
      await tx.httpIdempotencyKey.upsert({
        where: {
          key_userId_endpoint: { key: idempotencyKey, userId: actorId, endpoint },
        },
        update: {
          responseStatus: 201,
          responseBodyJson: dto as unknown as Prisma.InputJsonValue,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
        create: {
          key: idempotencyKey,
          userId: actorId,
          endpoint,
          responseStatus: 201,
          responseBodyJson: dto as unknown as Prisma.InputJsonValue,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      });
    }

    return { caseRecord: dto, replayed: false, statusCode: 201 };
  });
}

export async function listCases(
  courtId: string,
  query: ListCasesQuery,
): Promise<{ data: CaseDTO[]; meta: PaginationMeta }> {
  const where: Prisma.CaseWhereInput = { courtId };
  if (query.caseType) where.caseType = query.caseType;
  if (query.status) where.status = query.status;
  if (query.fromDate || query.toDate) {
    where.filingDate = {
      ...(query.fromDate ? { gte: new Date(`${query.fromDate}T00:00:00.000Z`) } : {}),
      ...(query.toDate ? { lte: new Date(`${query.toDate}T23:59:59.999Z`) } : {}),
    };
  }
  if (query.search) {
    where.OR = [
      { caseNumber: { contains: query.search, mode: 'insensitive' } },
      { title: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  const [total, rows] = await Promise.all([
    prisma.case.count({ where }),
    prisma.case.findMany({
      where,
      include: { assignedJudge: { select: { name: true } } },
      orderBy: { updatedAt: 'desc' },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);

  return {
    data: rows.map(mapCase),
    meta: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}

export async function getCaseDetail(courtId: string, caseId: string): Promise<CaseDetailDTO> {
  const row = await prisma.case.findFirst({
    where: { id: caseId, courtId },
    include: {
      assignedJudge: { select: { name: true } },
      events: {
        include: { actor: { select: { name: true } } },
        orderBy: { eventTime: 'desc' },
      },
      hearings: {
        include: {
          caseRecord: { select: { caseNumber: true, title: true } },
          judge: { select: { name: true } },
        },
        orderBy: { scheduledAt: 'desc' },
      },
      documents: {
        where: { deletedAt: null },
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  if (!row) {
    throw new NotFoundError('Case not found in your court');
  }

  const events: CaseEventDTO[] = row.events.map((e) => ({
    id: e.id,
    caseId: e.caseId,
    eventType: e.eventType,
    actorId: e.actorId,
    actorName: e.actor?.name ?? null,
    visibility: e.visibility,
    eventTime: e.eventTime.toISOString(),
    details: (e.detailsJson as Record<string, unknown>) ?? {},
    createdAt: e.createdAt.toISOString(),
  }));

  return {
    ...mapCase(row),
    events,
    hearings: row.hearings.map(mapHearing),
    documents: row.documents.map(mapDocument),
  };
}

export async function updateCaseStatus(
  courtId: string,
  caseId: string,
  actorId: string,
  input: UpdateCaseStatusInput,
  correlationId?: string,
): Promise<CaseDTO> {
  const { mapped, eventId, caseVisibility, caseNumber } = await prisma.$transaction(async (tx) => {
    const existing = await tx.case.findFirst({
      where: { id: caseId, courtId },
    });
    if (!existing) {
      throw new NotFoundError('Case not found in your court');
    }
    if (!isValidCaseTransition(existing.status, input.status)) {
      throw new BadRequestError(
        `Invalid case status transition from "${existing.status}" to "${input.status}"`,
      );
    }

    const updated = await tx.case.update({
      where: { id: caseId },
      data: { status: input.status },
      include: { assignedJudge: { select: { name: true } } },
    });

    const event = await tx.caseEvent.create({
      data: {
        caseId,
        eventType: 'CASE_STATUS_UPDATED',
        actorId,
        visibility: existing.visibility === 'public' ? 'public' : 'internal',
        detailsJson: {
          fromStatus: existing.status,
          toStatus: input.status,
          notes: input.notes ?? null,
        },
      },
    });

    await recordAudit(
      {
        actorId,
        courtId,
        action: 'CASE_STATUS_UPDATED',
        targetType: 'case',
        targetId: caseId,
        correlationId,
        metadata: { fromStatus: existing.status, toStatus: input.status },
      },
      tx,
    );

    return {
      mapped: mapCase(updated),
      eventId: event.id,
      caseVisibility: existing.visibility,
      caseNumber: existing.caseNumber,
    };
  });

  if (caseVisibility === 'public') {
    await dispatchPublicCaseNotifications({
      caseId,
      eventId,
      title: `Case ${caseNumber} status updated`,
      bodySafe: `Case ${caseNumber} status changed to "${input.status}".`,
    }).catch(() => {});
  }

  return mapped;
}

export async function assignCaseJudge(
  courtId: string,
  caseId: string,
  actorId: string,
  judgeId: string | null,
  correlationId?: string,
): Promise<CaseDTO> {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.case.findFirst({
      where: { id: caseId, courtId },
    });
    if (!existing) {
      throw new NotFoundError('Case not found in your court');
    }

    let judgeName: string | null = null;
    if (judgeId) {
      const judge = await assertActiveCourtJudge(tx, courtId, judgeId);
      judgeName = judge.name;
    }

    await tx.caseAccessGrant.updateMany({
      where: {
        caseId,
        accessType: 'judge_assignment',
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    });

    if (judgeId) {
      await tx.caseAccessGrant.create({
        data: {
          caseId,
          userId: judgeId,
          accessType: 'judge_assignment',
          grantedBy: actorId,
        },
      });
    }

    const updated = await tx.case.update({
      where: { id: caseId },
      data: { assignedJudgeId: judgeId },
      include: { assignedJudge: { select: { name: true } } },
    });

    await tx.caseEvent.create({
      data: {
        caseId,
        eventType: 'CASE_JUDGE_ASSIGNED',
        actorId,
        visibility: 'internal',
        detailsJson: {
          previousJudgeId: existing.assignedJudgeId,
          assignedJudgeId: judgeId,
          assignedJudgeName: judgeName,
        },
      },
    });

    await recordAudit(
      {
        actorId,
        courtId,
        action: 'CASE_JUDGE_ASSIGNED',
        targetType: 'case',
        targetId: caseId,
        correlationId,
        metadata: { assignedJudgeId: judgeId },
      },
      tx,
    );

    return mapCase(updated);
  });
}

export async function listApprovedLawyers(): Promise<LawyerProfileDTO[]> {
  const rows = await prisma.lawyerProfile.findMany({
    where: {
      verificationStatus: 'approved',
      user: { status: 'active', globalRole: 'LAWYER' },
    },
    include: { user: { select: { name: true, email: true } } },
    orderBy: { user: { name: 'asc' } },
  });

  return rows.map((r) => ({
    id: r.id,
    userId: r.userId,
    name: r.user.name,
    email: r.user.email,
    enrolmentNumber: r.enrolmentNumber,
    verificationStatus: r.verificationStatus,
    reviewedBy: r.reviewedBy,
    reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : null,
    rejectionReason: r.rejectionReason,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }));
}

export async function listCaseAccessGrants(
  courtId: string,
  caseId: string,
): Promise<CaseAccessGrantDTO[]> {
  const caseRecord = await prisma.case.findFirst({
    where: { id: caseId, courtId },
    select: { id: true },
  });
  if (!caseRecord) {
    throw new NotFoundError('Case not found in your court');
  }

  const grants = await prisma.caseAccessGrant.findMany({
    where: {
      caseId,
      accessType: { in: ['lawyer_representation', 'read_only'] },
    },
    include: { user: { select: { name: true, email: true } } },
    orderBy: { createdAt: 'desc' },
  });

  return grants.map((g) => ({
    id: g.id,
    caseId: g.caseId,
    userId: g.userId,
    userName: g.user.name,
    userEmail: g.user.email,
    accessType: g.accessType,
    grantedBy: g.grantedBy,
    expiresAt: g.expiresAt ? g.expiresAt.toISOString() : null,
    revokedAt: g.revokedAt ? g.revokedAt.toISOString() : null,
    createdAt: g.createdAt.toISOString(),
  }));
}

export async function grantCaseLawyerAccess(
  courtId: string,
  caseId: string,
  actorId: string,
  input: GrantLawyerAccessInput,
  correlationId?: string,
): Promise<CaseAccessGrantDTO> {
  const caseRecord = await prisma.case.findFirst({
    where: { id: caseId, courtId },
    select: { id: true },
  });
  if (!caseRecord) {
    throw new NotFoundError('Case not found in your court');
  }

  const lawyer = await prisma.user.findUnique({
    where: { id: input.lawyerUserId },
    include: { lawyerProfile: true },
  });
  if (
    !lawyer ||
    lawyer.status !== 'active' ||
    lawyer.globalRole !== 'LAWYER' ||
    lawyer.lawyerProfile?.verificationStatus !== 'approved'
  ) {
    throw new BadRequestError('Selected user must be an approved, active Lawyer.');
  }

  const existingActive = await prisma.caseAccessGrant.findFirst({
    where: {
      caseId,
      userId: input.lawyerUserId,
      revokedAt: null,
      accessType: { in: ['lawyer_representation', 'read_only'] },
    },
  });
  if (existingActive) {
    throw new ConflictError('This lawyer already has an active access grant on this case.');
  }

  const created = await prisma.$transaction(async (tx) => {
    const grant = await tx.caseAccessGrant.create({
      data: {
        caseId,
        userId: input.lawyerUserId,
        accessType: input.accessType,
        grantedBy: actorId,
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      },
      include: { user: { select: { name: true, email: true } } },
    });

    await tx.caseEvent.create({
      data: {
        caseId,
        eventType: 'LAWYER_ACCESS_GRANTED',
        actorId,
        visibility: 'internal',
        detailsJson: {
          grantId: grant.id,
          lawyerUserId: input.lawyerUserId,
          lawyerName: lawyer.name,
          accessType: input.accessType,
        },
      },
    });

    await recordAudit(
      {
        actorId,
        courtId,
        action: 'LAWYER_ACCESS_GRANTED',
        targetType: 'case_access_grant',
        targetId: grant.id,
        correlationId,
        metadata: { caseId, lawyerUserId: input.lawyerUserId },
      },
      tx,
    );

    return grant;
  });

  return {
    id: created.id,
    caseId: created.caseId,
    userId: created.userId,
    userName: created.user.name,
    userEmail: created.user.email,
    accessType: created.accessType,
    grantedBy: created.grantedBy,
    expiresAt: created.expiresAt ? created.expiresAt.toISOString() : null,
    revokedAt: created.revokedAt ? created.revokedAt.toISOString() : null,
    createdAt: created.createdAt.toISOString(),
  };
}

export async function revokeCaseAccessGrant(
  courtId: string,
  caseId: string,
  grantId: string,
  actorId: string,
  correlationId?: string,
): Promise<CaseAccessGrantDTO> {
  const existing = await prisma.caseAccessGrant.findFirst({
    where: { id: grantId, caseId, caseRecord: { courtId } },
    include: { user: { select: { name: true, email: true } } },
  });
  if (!existing) {
    throw new NotFoundError('Case access grant not found in your court');
  }
  if (existing.revokedAt) {
    throw new ConflictError('Case access grant is already revoked');
  }

  const revoked = await prisma.$transaction(async (tx) => {
    const grant = await tx.caseAccessGrant.update({
      where: { id: grantId },
      data: { revokedAt: new Date() },
      include: { user: { select: { name: true, email: true } } },
    });

    await tx.caseEvent.create({
      data: {
        caseId,
        eventType: 'LAWYER_ACCESS_REVOKED',
        actorId,
        visibility: 'internal',
        detailsJson: { grantId, lawyerUserId: existing.userId, lawyerName: existing.user.name },
      },
    });

    await recordAudit(
      {
        actorId,
        courtId,
        action: 'LAWYER_ACCESS_REVOKED',
        targetType: 'case_access_grant',
        targetId: grantId,
        correlationId,
        metadata: { caseId, lawyerUserId: existing.userId },
      },
      tx,
    );

    return grant;
  });

  return {
    id: revoked.id,
    caseId: revoked.caseId,
    userId: revoked.userId,
    userName: revoked.user.name,
    userEmail: revoked.user.email,
    accessType: revoked.accessType,
    grantedBy: revoked.grantedBy,
    expiresAt: revoked.expiresAt ? revoked.expiresAt.toISOString() : null,
    revokedAt: revoked.revokedAt ? revoked.revokedAt.toISOString() : null,
    createdAt: revoked.createdAt.toISOString(),
  };
}
