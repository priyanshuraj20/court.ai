import type {
  CaseDTO,
  CaseDetailDTO,
  CaseEventDTO,
  CitationDTO,
  HearingDTO,
  JudgeDashboardDTO,
  JudgeHearingDetailDTO,
  PaginationMeta,
  SummaryContentDTO,
  SummaryDTO,
  TranscriptDTO,
} from '@court-ai/shared-types';
import type { Prisma } from '@prisma/client';
import type { Readable } from 'node:stream';
import { prisma } from '../../config/db.js';
import { getPrivateDocumentStream } from '../../config/storage.js';
import { ForbiddenError, NotFoundError } from '../../utils/errors.js';
import { recordAudit } from '../audit/audit.service.js';
import { mapCase, mapDocument, mapHearing } from '../cases/cases.service.js';
import type { ListJudgeCasesQuery, ListJudgeHearingsQuery } from './judge.schemas.js';

export function buildAssignedCaseWhere(
  courtId: string,
  judgeId: string,
  now = new Date(),
): Prisma.CaseWhereInput {
  return {
    courtId,
    OR: [
      { assignedJudgeId: judgeId },
      {
        accessGrants: {
          some: {
            userId: judgeId,
            revokedAt: null,
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          },
        },
      },
    ],
  };
}

export async function assertJudgeCanAccessCase(
  courtId: string,
  judgeId: string,
  caseId: string,
): Promise<{ id: string; courtId: string; caseNumber: string; title: string }> {
  const existing = await prisma.case.findFirst({
    where: { id: caseId, courtId },
    select: {
      id: true,
      courtId: true,
      caseNumber: true,
      title: true,
      assignedJudgeId: true,
      accessGrants: {
        where: {
          userId: judgeId,
          revokedAt: null,
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
        select: { id: true },
        take: 1,
      },
    },
  });

  if (!existing) {
    throw new NotFoundError('Case not found in your court');
  }

  if (existing.assignedJudgeId !== judgeId && existing.accessGrants.length === 0) {
    throw new ForbiddenError('You are not assigned to this case');
  }

  return {
    id: existing.id,
    courtId: existing.courtId,
    caseNumber: existing.caseNumber,
    title: existing.title,
  };
}

export function mapTranscript(row: {
  id: string;
  hearingId: string;
  courtId: string;
  storageProvider: string;
  audioMimeType: string;
  audioSizeBytes: number;
  durationMs: number | null;
  status: TranscriptDTO['status'];
  reviewStatus: TranscriptDTO['reviewStatus'];
  provider: string | null;
  model: string | null;
  language: string | null;
  isDemoData: boolean;
  attemptCount: number;
  errorCategory: string | null;
  errorMessageSafe: string | null;
  reviewedBy: string | null;
  reviewedAt: Date | null;
  approvedBy: string | null;
  approvedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): TranscriptDTO {
  return {
    id: row.id,
    hearingId: row.hearingId,
    courtId: row.courtId,
    storageProvider: row.storageProvider,
    audioMimeType: row.audioMimeType,
    audioSizeBytes: row.audioSizeBytes,
    durationMs: row.durationMs,
    status: row.status,
    reviewStatus: row.reviewStatus,
    provider: row.provider,
    model: row.model,
    language: row.language,
    isDemoData: row.isDemoData,
    attemptCount: row.attemptCount,
    errorCategory: row.errorCategory,
    errorMessageSafe: row.errorMessageSafe,
    reviewedBy: row.reviewedBy,
    reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
    approvedBy: row.approvedBy,
    approvedAt: row.approvedAt ? row.approvedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapSummary(row: {
  id: string;
  sourceType: SummaryDTO['sourceType'];
  sourceId: string;
  caseId: string | null;
  courtId: string | null;
  language: SummaryDTO['language'];
  originalContentJson: unknown;
  editedContentJson: unknown;
  citationsJson: unknown;
  model: string;
  isAiGenerated: boolean;
  isDemoData: boolean;
  reviewStatus: SummaryDTO['reviewStatus'];
  reviewedBy: string | null;
  reviewedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): SummaryDTO {
  return {
    id: row.id,
    sourceType: row.sourceType,
    sourceId: row.sourceId,
    caseId: row.caseId,
    courtId: row.courtId,
    language: row.language,
    originalContent: row.originalContentJson as SummaryContentDTO,
    editedContent: (row.editedContentJson as SummaryContentDTO | null) ?? null,
    citations: (row.citationsJson as CitationDTO[]) ?? [],
    model: row.model,
    isAiGenerated: true,
    isDemoData: row.isDemoData,
    reviewStatus: row.reviewStatus,
    reviewedBy: row.reviewedBy,
    reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function getJudgeDashboard(
  courtId: string,
  judgeId: string,
): Promise<JudgeDashboardDTO> {
  const court = await prisma.court.findUnique({
    where: { id: courtId },
    select: { id: true, name: true, code: true, location: true, status: true },
  });
  if (!court) {
    throw new NotFoundError('Assigned court not found');
  }

  const now = new Date();
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(now);
  endOfDay.setHours(23, 59, 59, 999);

  const assignedWhere = buildAssignedCaseWhere(courtId, judgeId, now);

  const [
    assignedCases,
    todayHearings,
    upcomingHearings,
    pendingTranscriptReviews,
    pendingSummaryReviews,
    todayHearingRows,
    upcomingHearingRows,
    recentCaseRows,
  ] = await Promise.all([
    prisma.case.count({ where: assignedWhere }),
    prisma.hearing.count({
      where: {
        courtId,
        judgeId,
        status: 'scheduled',
        scheduledAt: { gte: startOfDay, lte: endOfDay },
      },
    }),
    prisma.hearing.count({
      where: {
        courtId,
        judgeId,
        status: 'scheduled',
        scheduledAt: { gt: endOfDay },
      },
    }),
    prisma.transcript.count({
      where: {
        courtId,
        reviewStatus: 'draft',
        status: { in: ['ready', 'needs_review'] },
        hearing: { judgeId },
      },
    }),
    prisma.summary.count({
      where: {
        courtId,
        audienceRole: 'judge',
        reviewStatus: 'draft',
        OR: [{ createdBy: judgeId }, { caseRecord: assignedWhere }],
      },
    }),
    prisma.hearing.findMany({
      where: {
        courtId,
        judgeId,
        status: 'scheduled',
        scheduledAt: { gte: startOfDay, lte: endOfDay },
      },
      include: {
        caseRecord: { select: { caseNumber: true, title: true } },
        judge: { select: { name: true } },
      },
      orderBy: { scheduledAt: 'asc' },
      take: 5,
    }),
    prisma.hearing.findMany({
      where: {
        courtId,
        judgeId,
        status: 'scheduled',
        scheduledAt: { gt: endOfDay },
      },
      include: {
        caseRecord: { select: { caseNumber: true, title: true } },
        judge: { select: { name: true } },
      },
      orderBy: { scheduledAt: 'asc' },
      take: 5,
    }),
    prisma.case.findMany({
      where: assignedWhere,
      include: { assignedJudge: { select: { name: true } } },
      orderBy: { updatedAt: 'desc' },
      take: 5,
    }),
  ]);

  return {
    court,
    counts: {
      assignedCases,
      todayHearings,
      upcomingHearings,
      pendingTranscriptReviews,
      pendingSummaryReviews,
    },
    todayHearingsList: todayHearingRows.map(mapHearing),
    upcomingHearingsList: upcomingHearingRows.map(mapHearing),
    recentAssignedCases: recentCaseRows.map(mapCase),
  };
}

export async function listJudgeCases(
  courtId: string,
  judgeId: string,
  query: ListJudgeCasesQuery,
): Promise<{ items: CaseDTO[]; meta: PaginationMeta }> {
  const assignedWhere = buildAssignedCaseWhere(courtId, judgeId);
  const searchFilter: Prisma.CaseWhereInput | undefined = query.search
    ? {
        OR: [
          { caseNumber: { contains: query.search, mode: 'insensitive' } },
          { title: { contains: query.search, mode: 'insensitive' } },
        ],
      }
    : undefined;

  const where: Prisma.CaseWhereInput = {
    AND: [
      assignedWhere,
      ...(query.caseType ? [{ caseType: query.caseType }] : []),
      ...(query.status ? [{ status: query.status }] : []),
      ...(searchFilter ? [searchFilter] : []),
    ],
  };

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
    items: rows.map(mapCase),
    meta: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}

export async function getJudgeCaseDetail(
  courtId: string,
  judgeId: string,
  caseId: string,
): Promise<CaseDetailDTO> {
  await assertJudgeCanAccessCase(courtId, judgeId, caseId);

  const row = await prisma.case.findFirst({
    where: { id: caseId, courtId },
    include: {
      assignedJudge: { select: { name: true } },
      events: {
        include: { actor: { select: { name: true } } },
        orderBy: { eventTime: 'desc' },
        take: 50,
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

  const events: CaseEventDTO[] = row.events.map((ev) => ({
    id: ev.id,
    caseId: ev.caseId,
    eventType: ev.eventType,
    actorId: ev.actorId,
    actorName: ev.actor?.name ?? null,
    visibility: ev.visibility,
    eventTime: ev.eventTime.toISOString(),
    details: (ev.detailsJson as Record<string, unknown>) ?? {},
    createdAt: ev.createdAt.toISOString(),
  }));

  return {
    ...mapCase(row),
    events,
    hearings: row.hearings.map(mapHearing),
    documents: row.documents.map(mapDocument),
  };
}

export async function listJudgeHearings(
  courtId: string,
  judgeId: string,
  query: ListJudgeHearingsQuery,
): Promise<{ items: HearingDTO[]; meta: PaginationMeta }> {
  const now = new Date();
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(now);
  endOfDay.setHours(23, 59, 59, 999);

  let scheduledAtFilter: Prisma.DateTimeFilter | undefined;
  if (query.scope === 'today') {
    scheduledAtFilter = { gte: startOfDay, lte: endOfDay };
  } else if (query.scope === 'upcoming') {
    scheduledAtFilter = { gt: endOfDay };
  } else if (query.scope === 'past') {
    scheduledAtFilter = { lt: startOfDay };
  }

  const where: Prisma.HearingWhereInput = {
    courtId,
    judgeId,
    ...(query.status ? { status: query.status } : {}),
    ...(scheduledAtFilter ? { scheduledAt: scheduledAtFilter } : {}),
  };

  const [total, rows] = await Promise.all([
    prisma.hearing.count({ where }),
    prisma.hearing.findMany({
      where,
      include: {
        caseRecord: { select: { caseNumber: true, title: true } },
        judge: { select: { name: true } },
      },
      orderBy: { scheduledAt: query.scope === 'past' ? 'desc' : 'asc' },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);

  return {
    items: rows.map(mapHearing),
    meta: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}

export async function getJudgeHearingDetail(
  courtId: string,
  judgeId: string,
  hearingId: string,
): Promise<JudgeHearingDetailDTO> {
  const hearing = await prisma.hearing.findFirst({
    where: { id: hearingId, courtId },
    include: {
      caseRecord: {
        select: { id: true, caseNumber: true, title: true, status: true, caseType: true, assignedJudgeId: true },
      },
      judge: { select: { name: true } },
      transcript: true,
    },
  });

  if (!hearing) {
    throw new NotFoundError('Hearing not found in your court');
  }

  if (hearing.judgeId !== judgeId) {
    await assertJudgeCanAccessCase(courtId, judgeId, hearing.caseId);
  }

  const summaries = hearing.transcript
    ? await prisma.summary.findMany({
        where: {
          courtId,
          sourceType: 'transcript',
          sourceId: hearing.transcript.id,
        },
        orderBy: { createdAt: 'desc' },
      })
    : [];

  return {
    ...mapHearing(hearing),
    caseStatus: hearing.caseRecord.status,
    caseType: hearing.caseRecord.caseType,
    transcript: hearing.transcript ? mapTranscript(hearing.transcript) : null,
    summaries: summaries.map(mapSummary),
  };
}

export async function downloadJudgeDocument(
  courtId: string,
  judgeId: string,
  documentId: string,
  correlationId?: string,
): Promise<{ stream: Readable; filename: string; mimeType: string; sizeBytes: number }> {
  const doc = await prisma.document.findFirst({
    where: { id: documentId, courtId, deletedAt: null },
  });

  if (!doc || !doc.caseId) {
    throw new NotFoundError('Document not found in your court');
  }

  await assertJudgeCanAccessCase(courtId, judgeId, doc.caseId);

  const stream = await getPrivateDocumentStream(doc.storageProvider, doc.objectKey);
  const safeBase = doc.title.replace(/[^A-Za-z0-9._-]+/g, '_').slice(0, 80) || 'document';

  await recordAudit({
    actorId: judgeId,
    courtId,
    action: 'JUDGE_DOCUMENT_DOWNLOADED',
    targetType: 'document',
    targetId: doc.id,
    correlationId,
    metadata: { caseId: doc.caseId },
  });

  return {
    stream,
    filename: safeBase.endsWith('.pdf') ? safeBase : `${safeBase}.pdf`,
    mimeType: doc.mimeType,
    sizeBytes: doc.sizeBytes,
  };
}
