import type {
  PaginationMeta,
  PublicCaseDTO,
  PublicCaseDetailDTO,
  PublicCaseHearingDTO,
  PublicCaseTimelineEventDTO,
} from '@court-ai/shared-types';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/db.js';
import { NotFoundError } from '../../utils/errors.js';
import type { PublicCaseListQuery } from './public.schemas.js';

type PublicCaseRow = {
  id: string;
  courtId: string;
  caseNumber: string;
  year: number;
  caseType: PublicCaseDTO['caseType'];
  title: string;
  status: PublicCaseDTO['status'];
  filingDate: Date;
  publicPartiesSummary: string | null;
  updatedAt: Date;
  court: { name: string; code: string };
  hearings?: Array<{ scheduledAt: Date }>;
};

export function mapPublicCase(row: PublicCaseRow): PublicCaseDTO {
  return {
    id: row.id,
    courtId: row.courtId,
    courtName: row.court.name,
    courtCode: row.court.code,
    caseNumber: row.caseNumber,
    year: row.year,
    caseType: row.caseType,
    title: row.title,
    status: row.status,
    filingDate: row.filingDate.toISOString().slice(0, 10),
    publicPartiesSummary: row.publicPartiesSummary,
    nextHearingAt: row.hearings?.[0]?.scheduledAt
      ? row.hearings[0].scheduledAt.toISOString()
      : null,
    updatedAt: row.updatedAt.toISOString(),
  };
}

function summarizePublicEvent(eventType: string, detailsJson: unknown): string {
  const d = (detailsJson ?? {}) as Record<string, unknown>;
  switch (eventType) {
    case 'CASE_CREATED':
      return 'Case registered in court registry.';
    case 'CASE_STATUS_UPDATED':
      return `Case status updated to ${String(d.toStatus ?? 'updated')}.`;
    case 'HEARING_SCHEDULED':
      return `Hearing scheduled${d.courtroom ? ` in ${String(d.courtroom)}` : ''}.`;
    case 'HEARING_RESCHEDULED':
      return 'Hearing rescheduled to a new date.';
    case 'HEARING_CANCELLED':
      return 'Scheduled hearing was cancelled.';
    case 'HEARING_COMPLETED':
      return 'Scheduled hearing completed.';
    default:
      return eventType.replace(/_/g, ' ').toLowerCase();
  }
}

export async function listPublicCourts() {
  return prisma.court.findMany({
    where: { status: 'active' },
    select: { id: true, name: true, code: true, location: true },
    orderBy: { name: 'asc' },
  });
}

export async function searchPublicCases(
  query: PublicCaseListQuery,
): Promise<{ data: PublicCaseDTO[]; meta: PaginationMeta }> {
  const where: Prisma.CaseWhereInput = {
    visibility: 'public',
    court: { status: 'active' },
  };

  if (query.courtId) where.courtId = query.courtId;
  if (query.caseType) where.caseType = query.caseType;
  if (query.status) where.status = query.status;
  if (query.q) {
    where.OR = [
      { caseNumber: { contains: query.q, mode: 'insensitive' } },
      { title: { contains: query.q, mode: 'insensitive' } },
      { publicPartiesSummary: { contains: query.q, mode: 'insensitive' } },
    ];
  }

  const now = new Date();
  const skip = (query.page - 1) * query.limit;

  const [total, rows] = await Promise.all([
    prisma.case.count({ where }),
    prisma.case.findMany({
      where,
      skip,
      take: query.limit,
      orderBy: { updatedAt: 'desc' },
      include: {
        court: { select: { name: true, code: true } },
        hearings: {
          where: {
            visibility: 'public',
            status: 'scheduled',
            scheduledAt: { gte: now },
          },
          orderBy: { scheduledAt: 'asc' },
          take: 1,
          select: { scheduledAt: true },
        },
      },
    }),
  ]);

  return {
    data: rows.map(mapPublicCase),
    meta: {
      page: query.page,
      pageSize: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getPublicCaseDetail(caseId: string): Promise<PublicCaseDetailDTO> {
  const row = await prisma.case.findFirst({
    where: {
      id: caseId,
      visibility: 'public',
      court: { status: 'active' },
    },
    include: {
      court: { select: { name: true, code: true } },
      hearings: {
        where: { visibility: 'public' },
        orderBy: { scheduledAt: 'desc' },
        select: {
          id: true,
          scheduledAt: true,
          courtroom: true,
          purpose: true,
          status: true,
        },
      },
      events: {
        where: { visibility: 'public' },
        orderBy: { eventTime: 'desc' },
        take: 30,
        select: {
          id: true,
          eventType: true,
          eventTime: true,
          detailsJson: true,
        },
      },
    },
  });

  if (!row) {
    throw new NotFoundError('Public case record not found');
  }

  const now = new Date();
  const nextHearing = row.hearings
    .filter((h) => h.status === 'scheduled' && h.scheduledAt >= now)
    .sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime())[0];

  const hearings: PublicCaseHearingDTO[] = row.hearings.map((h) => ({
    id: h.id,
    scheduledAt: h.scheduledAt.toISOString(),
    courtroom: h.courtroom,
    purpose: h.purpose,
    status: h.status,
  }));

  const timeline: PublicCaseTimelineEventDTO[] = row.events.map((ev) => ({
    id: ev.id,
    eventType: ev.eventType,
    eventTime: ev.eventTime.toISOString(),
    summary: summarizePublicEvent(ev.eventType, ev.detailsJson),
  }));

  return {
    ...mapPublicCase({
      ...row,
      hearings: nextHearing ? [{ scheduledAt: nextHearing.scheduledAt }] : [],
    }),
    hearings,
    timeline,
  };
}
