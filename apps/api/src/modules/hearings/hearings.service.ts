import type { HearingDTO, PaginationMeta } from '@court-ai/shared-types';
import { Prisma } from '@prisma/client';
import { prisma } from '../../config/db.js';
import { BadRequestError, ConflictError, NotFoundError } from '../../utils/errors.js';
import { recordAudit } from '../audit/audit.service.js';
import { mapHearing } from '../cases/cases.service.js';
import type {
  CreateHearingInput,
  ListHearingsQuery,
  UpdateHearingInput,
} from './hearings.schemas.js';

const HEARING_BUFFER_MS = 30 * 60 * 1000;

async function assertJudgeAvailable(
  tx: Prisma.TransactionClient,
  courtId: string,
  judgeId: string,
  scheduledAt: Date,
  excludeHearingId?: string,
): Promise<void> {
  // Serialize concurrent scheduling checks for the same Judge
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${judgeId}))`;

  const windowStart = new Date(scheduledAt.getTime() - HEARING_BUFFER_MS);
  const windowEnd = new Date(scheduledAt.getTime() + HEARING_BUFFER_MS);

  const [judgeRole, overlapping] = await Promise.all([
    tx.userCourtRole.findFirst({
      where: {
        courtId,
        userId: judgeId,
        role: 'JUDGE',
        status: 'active',
        user: { status: 'active' },
      },
    }),
    tx.hearing.findFirst({
      where: {
        courtId,
        judgeId,
        status: 'scheduled',
        ...(excludeHearingId ? { id: { not: excludeHearingId } } : {}),
        scheduledAt: {
          gt: windowStart,
          lt: windowEnd,
        },
      },
      select: { id: true, scheduledAt: true },
    }),
  ]);

  if (!judgeRole) {
    throw new BadRequestError('Selected Judge is not active in this court');
  }

  if (overlapping) {
    throw new ConflictError(
      'Selected Judge already has a scheduled hearing within 30 minutes of this time',
    );
  }
}

export async function createHearing(
  courtId: string,
  actorId: string,
  input: CreateHearingInput,
  correlationId?: string,
): Promise<HearingDTO> {
  const scheduledAt = new Date(input.scheduledAt);
  if (Number.isNaN(scheduledAt.getTime())) {
    throw new BadRequestError('Invalid scheduled date/time');
  }

  return prisma.$transaction(
    async (tx) => {
      const caseRecord = await tx.case.findFirst({
        where: { id: input.caseId, courtId },
        select: { id: true, caseNumber: true, status: true },
      });
      if (!caseRecord) {
        throw new NotFoundError('Case not found in your court');
      }
      if (caseRecord.status === 'disposed') {
        throw new BadRequestError('Cannot schedule a hearing for a disposed case');
      }

      await assertJudgeAvailable(tx, courtId, input.judgeId, scheduledAt);

      // Note: Do NOT create CaseAccessGrant here (DEC-07: hearing scheduling != case assignment)
      const created = await tx.hearing.create({
        data: {
          courtId,
          caseId: input.caseId,
          judgeId: input.judgeId,
          scheduledAt,
          courtroom: input.courtroom,
          purpose: input.purpose,
          status: 'scheduled',
          visibility: input.visibility,
          createdBy: actorId,
        },
        include: {
          caseRecord: { select: { caseNumber: true, title: true } },
          judge: { select: { name: true } },
        },
      });

      await Promise.all([
        tx.caseEvent.create({
          data: {
            caseId: input.caseId,
            eventType: 'HEARING_SCHEDULED',
            actorId,
            visibility: input.visibility === 'public' ? 'public' : 'internal',
            detailsJson: {
              hearingId: created.id,
              judgeId: input.judgeId,
              judgeName: created.judge.name,
              scheduledAt: scheduledAt.toISOString(),
              courtroom: input.courtroom,
              purpose: input.purpose,
            },
          },
        }),
        recordAudit(
          {
            actorId,
            courtId,
            action: 'HEARING_SCHEDULED',
            targetType: 'hearing',
            targetId: created.id,
            correlationId,
            metadata: {
              caseId: input.caseId,
              judgeId: input.judgeId,
              scheduledAt: scheduledAt.toISOString(),
            },
          },
          tx,
        ),
      ]);

      return mapHearing(created);
    },
    { maxWait: 10_000, timeout: 15_000 },
  );
}

export async function listHearings(
  courtId: string,
  query: ListHearingsQuery,
): Promise<{ data: HearingDTO[]; meta: PaginationMeta }> {
  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);

  const where: Prisma.HearingWhereInput = { courtId };
  if (query.status) where.status = query.status;
  if (query.caseId) where.caseId = query.caseId;

  if (query.bucket === 'today') {
    where.scheduledAt = { gte: startOfToday, lte: endOfToday };
  } else if (query.bucket === 'upcoming') {
    where.scheduledAt = { gt: endOfToday };
  } else if (query.bucket === 'past') {
    where.scheduledAt = { lt: startOfToday };
  }

  const [total, rows] = await Promise.all([
    prisma.hearing.count({ where }),
    prisma.hearing.findMany({
      where,
      include: {
        caseRecord: { select: { caseNumber: true, title: true } },
        judge: { select: { name: true } },
      },
      orderBy: { scheduledAt: query.bucket === 'past' ? 'desc' : 'asc' },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);

  return {
    data: rows.map(mapHearing),
    meta: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}

export async function updateHearing(
  courtId: string,
  hearingId: string,
  actorId: string,
  input: UpdateHearingInput,
  correlationId?: string,
): Promise<HearingDTO> {
  return prisma.$transaction(
    async (tx) => {
      const existing = await tx.hearing.findFirst({
        where: { id: hearingId, courtId },
        include: {
          caseRecord: { select: { caseNumber: true, title: true } },
          judge: { select: { name: true } },
        },
      });
      if (!existing) {
        throw new NotFoundError('Hearing not found in your court');
      }

      const nextScheduledAt = input.scheduledAt ? new Date(input.scheduledAt) : existing.scheduledAt;
      const nextJudgeId = input.judgeId ?? existing.judgeId;
      const nextStatus = input.status ?? existing.status;

      const isRescheduling =
        Boolean(input.scheduledAt) && nextScheduledAt.getTime() !== existing.scheduledAt.getTime();

      if (nextStatus === 'scheduled') {
        await assertJudgeAvailable(tx, courtId, nextJudgeId, nextScheduledAt, existing.id);
      }

      // If rescheduling to a new time, mark old hearing rescheduled and create linked new hearing
      if (isRescheduling && input.status === 'rescheduled') {
        await tx.hearing.update({
          where: { id: existing.id },
          data: { status: 'rescheduled' },
        });

        const created = await tx.hearing.create({
          data: {
            courtId,
            caseId: existing.caseId,
            judgeId: nextJudgeId,
            scheduledAt: nextScheduledAt,
            courtroom: input.courtroom ?? existing.courtroom,
            purpose: input.purpose ?? existing.purpose,
            status: 'scheduled',
            rescheduledFromId: existing.id,
            visibility: input.visibility ?? existing.visibility,
            createdBy: actorId,
          },
          include: {
            caseRecord: { select: { caseNumber: true, title: true } },
            judge: { select: { name: true } },
          },
        });

        await Promise.all([
          tx.caseEvent.create({
            data: {
              caseId: existing.caseId,
              eventType: 'HEARING_RESCHEDULED',
              actorId,
              visibility: created.visibility === 'public' ? 'public' : 'internal',
              detailsJson: {
                previousHearingId: existing.id,
                newHearingId: created.id,
                previousScheduledAt: existing.scheduledAt.toISOString(),
                newScheduledAt: nextScheduledAt.toISOString(),
                notes: input.notes ?? null,
              },
            },
          }),
          recordAudit(
            {
              actorId,
              courtId,
              action: 'HEARING_RESCHEDULED',
              targetType: 'hearing',
              targetId: created.id,
              correlationId,
              metadata: {
                previousHearingId: existing.id,
                newScheduledAt: nextScheduledAt.toISOString(),
              },
            },
            tx,
          ),
        ]);

        return mapHearing(created);
      }

      const updated = await tx.hearing.update({
        where: { id: existing.id },
        data: {
          scheduledAt: nextScheduledAt,
          judgeId: nextJudgeId,
          courtroom: input.courtroom ?? existing.courtroom,
          purpose: input.purpose ?? existing.purpose,
          status: nextStatus,
          visibility: input.visibility ?? existing.visibility,
        },
        include: {
          caseRecord: { select: { caseNumber: true, title: true } },
          judge: { select: { name: true } },
        },
      });

      const eventType = nextStatus === 'cancelled' ? 'HEARING_CANCELLED' : 'HEARING_UPDATED';
      await Promise.all([
        tx.caseEvent.create({
          data: {
            caseId: existing.caseId,
            eventType,
            actorId,
            visibility: updated.visibility === 'public' ? 'public' : 'internal',
            detailsJson: {
              hearingId: updated.id,
              status: updated.status,
              scheduledAt: updated.scheduledAt.toISOString(),
              notes: input.notes ?? null,
            },
          },
        }),
        recordAudit(
          {
            actorId,
            courtId,
            action: eventType,
            targetType: 'hearing',
            targetId: updated.id,
            correlationId,
            metadata: { status: updated.status, scheduledAt: updated.scheduledAt.toISOString() },
          },
          tx,
        ),
      ]);

      return mapHearing(updated);
    },
    { maxWait: 10_000, timeout: 15_000 },
  );
}
