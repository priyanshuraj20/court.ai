import type { Prisma, PrismaClient } from '@prisma/client';
import type { AuditLogDTO, PaginationMeta } from '@court-ai/shared-types';
import { prisma } from '../../config/db.js';

export interface RecordAuditInput {
  actorId?: string | null;
  courtId?: string | null;
  action: string;
  targetType: string;
  targetId: string;
  correlationId?: string | null;
  metadata?: Record<string, unknown>;
}

export interface ListAuditParams {
  page: number;
  pageSize: number;
  courtId?: string;
  actorId?: string;
  action?: string;
  targetType?: string;
  fromDate?: Date;
  toDate?: Date;
}

type DbClient = PrismaClient | Prisma.TransactionClient;

export async function recordAudit(input: RecordAuditInput, db: DbClient = prisma): Promise<void> {
  await db.auditLog.create({
    data: {
      actorId: input.actorId ?? null,
      courtId: input.courtId ?? null,
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId,
      correlationId: input.correlationId ?? null,
      metadataJson: (input.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
    },
  });
}

export async function listAuditLogs(
  params: ListAuditParams,
): Promise<{ items: AuditLogDTO[]; meta: PaginationMeta }> {
  const where: Prisma.AuditLogWhereInput = {
    ...(params.courtId ? { courtId: params.courtId } : {}),
    ...(params.actorId ? { actorId: params.actorId } : {}),
    ...(params.action ? { action: { contains: params.action, mode: 'insensitive' } } : {}),
    ...(params.targetType ? { targetType: params.targetType } : {}),
    ...(params.fromDate || params.toDate
      ? {
          createdAt: {
            ...(params.fromDate ? { gte: params.fromDate } : {}),
            ...(params.toDate ? { lte: params.toDate } : {}),
          },
        }
      : {}),
  };

  const skip = (params.page - 1) * params.pageSize;

  const [total, rows] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      include: {
        actor: { select: { id: true, name: true, email: true } },
        court: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: params.pageSize,
    }),
  ]);

  const items: AuditLogDTO[] = rows.map((row) => ({
    id: row.id,
    actorId: row.actorId,
    actorName: row.actor?.name ?? null,
    actorEmail: row.actor?.email ?? null,
    courtId: row.courtId,
    courtName: row.court?.name ?? null,
    action: row.action,
    targetType: row.targetType,
    targetId: row.targetId,
    correlationId: row.correlationId,
    metadata: (row.metadataJson as Record<string, unknown> | null) ?? null,
    createdAt: row.createdAt.toISOString(),
  }));

  return {
    items,
    meta: {
      page: params.page,
      pageSize: params.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / params.pageSize)),
    },
  };
}
