import type { Prisma } from '@prisma/client';
import type {
  CourtDTO,
  LawyerProfileDTO,
  LawyerVerificationStatus,
  PaginationMeta,
  SuperAdminDashboardDTO,
} from '@court-ai/shared-types';
import { prisma } from '../../config/db.js';
import { invalidateAuthUserCache } from '../../middleware/auth.js';
import { ConflictError, NotFoundError } from '../../utils/errors.js';
import { listAuditLogs, recordAudit } from '../audit/audit.service.js';
import type { CreateCourtInput, UpdateCourtInput } from './courts.schemas.js';

function mapCourt(row: {
  id: string;
  name: string;
  code: string;
  location: string;
  description: string | null;
  status: 'active' | 'inactive';
  deactivatedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  _count?: { userCourtRoles: number; invitations: number };
}): CourtDTO {
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    location: row.location,
    description: row.description,
    status: row.status,
    deactivatedAt: row.deactivatedAt ? row.deactivatedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    ...(row._count ? { _count: row._count } : {}),
  };
}

export async function getSuperAdminDashboard(): Promise<SuperAdminDashboardDTO> {
  const now = new Date();
  const [totalCourts, activeCourts, activeCourtAdmins, pendingInvitations, recentCourtRows, auditPage] =
    await Promise.all([
      prisma.court.count(),
      prisma.court.count({ where: { status: 'active' } }),
      prisma.userCourtRole.count({
        where: {
          role: 'COURT_ADMIN',
          status: 'active',
          court: { status: 'active' },
          user: { status: 'active' },
        },
      }),
      prisma.courtInvitation.count({
        where: {
          usedAt: null,
          revokedAt: null,
          expiresAt: { gt: now },
        },
      }),
      prisma.court.findMany({
        orderBy: { createdAt: 'desc' },
        take: 5,
        include: { _count: { select: { userCourtRoles: true, invitations: true } } },
      }),
      listAuditLogs({ page: 1, pageSize: 10 }),
    ]);

  return {
    counts: {
      totalCourts,
      activeCourts,
      inactiveCourts: totalCourts - activeCourts,
      activeCourtAdmins,
      pendingInvitations,
    },
    recentCourts: recentCourtRows.map(mapCourt),
    recentAuditLogs: auditPage.items,
  };
}

export async function listCourts(params: {
  page: number;
  pageSize: number;
  search?: string;
  status?: 'active' | 'inactive';
}): Promise<{ items: CourtDTO[]; meta: PaginationMeta }> {
  const where: Prisma.CourtWhereInput = {
    ...(params.status ? { status: params.status } : {}),
    ...(params.search
      ? {
          OR: [
            { name: { contains: params.search, mode: 'insensitive' } },
            { code: { contains: params.search, mode: 'insensitive' } },
            { location: { contains: params.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };
  const skip = (params.page - 1) * params.pageSize;

  const [total, rows] = await Promise.all([
    prisma.court.count({ where }),
    prisma.court.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: params.pageSize,
      include: { _count: { select: { userCourtRoles: true, invitations: true } } },
    }),
  ]);

  return {
    items: rows.map(mapCourt),
    meta: {
      page: params.page,
      pageSize: params.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / params.pageSize)),
    },
  };
}

export async function createCourt(
  input: CreateCourtInput,
  actorId: string,
  correlationId?: string,
): Promise<CourtDTO> {
  const normalizedCode = input.code.trim().toUpperCase();
  const created = await prisma.$transaction(async (tx) => {
    const court = await tx.court.create({
      data: {
        name: input.name.trim(),
        code: normalizedCode,
        location: input.location.trim(),
        description: input.description?.trim() || null,
        status: 'active',
      },
      include: { _count: { select: { userCourtRoles: true, invitations: true } } },
    });

    await recordAudit(
      {
        actorId,
        courtId: court.id,
        action: 'COURT_CREATED',
        targetType: 'court',
        targetId: court.id,
        correlationId,
        metadata: { name: court.name, code: court.code },
      },
      tx,
    );
    return court;
  });

  return mapCourt(created);
}

export async function updateCourt(
  courtId: string,
  input: UpdateCourtInput,
  actorId: string,
  correlationId?: string,
): Promise<CourtDTO> {
  const existing = await prisma.court.findUnique({ where: { id: courtId } });
  if (!existing) {
    throw new NotFoundError('Court not found');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const court = await tx.court.update({
      where: { id: courtId },
      data: {
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.code !== undefined ? { code: input.code.trim().toUpperCase() } : {}),
        ...(input.location !== undefined ? { location: input.location.trim() } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
      },
      include: { _count: { select: { userCourtRoles: true, invitations: true } } },
    });

    await recordAudit(
      {
        actorId,
        courtId: court.id,
        action: 'COURT_UPDATED',
        targetType: 'court',
        targetId: court.id,
        correlationId,
        metadata: { updatedFields: Object.keys(input) },
      },
      tx,
    );
    return court;
  });

  return mapCourt(updated);
}

export async function deactivateCourt(
  courtId: string,
  actorId: string,
  correlationId?: string,
): Promise<CourtDTO> {
  const existing = await prisma.court.findUnique({ where: { id: courtId } });
  if (!existing) {
    throw new NotFoundError('Court not found');
  }
  if (existing.status === 'inactive') {
    throw new ConflictError('Court is already inactive');
  }

  const deactivated = await prisma.$transaction(async (tx) => {
    const court = await tx.court.update({
      where: { id: courtId },
      data: { status: 'inactive', deactivatedAt: new Date() },
      include: { _count: { select: { userCourtRoles: true, invitations: true } } },
    });

    // DEC-05: Revoke active refresh sessions for all users belonging to this court
    const courtUserRoles = await tx.userCourtRole.findMany({
      where: { courtId },
      select: { userId: true },
    });
    const userIds = courtUserRoles.map((r) => r.userId);
    if (userIds.length > 0) {
      await tx.refreshToken.updateMany({
        where: { userId: { in: userIds }, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    await recordAudit(
      {
        actorId,
        courtId: court.id,
        action: 'COURT_DEACTIVATED',
        targetType: 'court',
        targetId: court.id,
        correlationId,
        metadata: { revokedUsersCount: userIds.length },
      },
      tx,
    );
    return court;
  });

  invalidateAuthUserCache();
  return mapCourt(deactivated);
}

export async function activateCourt(
  courtId: string,
  actorId: string,
  correlationId?: string,
): Promise<CourtDTO> {
  const existing = await prisma.court.findUnique({ where: { id: courtId } });
  if (!existing) {
    throw new NotFoundError('Court not found');
  }
  if (existing.status === 'active') {
    throw new ConflictError('Court is already active');
  }

  const activated = await prisma.$transaction(async (tx) => {
    const court = await tx.court.update({
      where: { id: courtId },
      data: { status: 'active', deactivatedAt: null },
      include: { _count: { select: { userCourtRoles: true, invitations: true } } },
    });

    await recordAudit(
      {
        actorId,
        courtId: court.id,
        action: 'COURT_ACTIVATED',
        targetType: 'court',
        targetId: court.id,
        correlationId,
      },
      tx,
    );
    return court;
  });

  invalidateAuthUserCache();
  return mapCourt(activated);
}

function mapLawyerProfile(row: {
  id: string;
  userId: string;
  enrolmentNumber: string;
  verificationStatus: LawyerVerificationStatus;
  reviewedBy: string | null;
  reviewedAt: Date | null;
  rejectionReason: string | null;
  createdAt: Date;
  updatedAt: Date;
  user: { name: string; email: string };
}): LawyerProfileDTO {
  return {
    id: row.id,
    userId: row.userId,
    name: row.user.name,
    email: row.user.email,
    enrolmentNumber: row.enrolmentNumber,
    verificationStatus: row.verificationStatus,
    reviewedBy: row.reviewedBy,
    reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
    rejectionReason: row.rejectionReason,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listLawyers(params: {
  page: number;
  pageSize: number;
  status?: LawyerVerificationStatus;
  search?: string;
}): Promise<{ items: LawyerProfileDTO[]; meta: PaginationMeta }> {
  const where: Prisma.LawyerProfileWhereInput = {
    ...(params.status ? { verificationStatus: params.status } : {}),
    ...(params.search
      ? {
          OR: [
            { enrolmentNumber: { contains: params.search, mode: 'insensitive' } },
            { user: { name: { contains: params.search, mode: 'insensitive' } } },
            { user: { email: { contains: params.search, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };

  const [total, rows] = await Promise.all([
    prisma.lawyerProfile.count({ where }),
    prisma.lawyerProfile.findMany({
      where,
      include: { user: { select: { name: true, email: true } } },
      orderBy: [{ verificationStatus: 'asc' }, { createdAt: 'desc' }],
      skip: (params.page - 1) * params.pageSize,
      take: params.pageSize,
    }),
  ]);

  return {
    items: rows.map(mapLawyerProfile),
    meta: {
      page: params.page,
      pageSize: params.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / params.pageSize)),
    },
  };
}

export async function verifyLawyer(
  profileId: string,
  input: { verificationStatus: 'approved' | 'rejected'; rejectionReason?: string },
  actorId: string,
  correlationId?: string,
): Promise<LawyerProfileDTO> {
  const existing = await prisma.lawyerProfile.findUnique({
    where: { id: profileId },
    include: { user: { select: { name: true, email: true } } },
  });
  if (!existing) {
    throw new NotFoundError('Lawyer profile not found');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const saved = await tx.lawyerProfile.update({
      where: { id: profileId },
      data: {
        verificationStatus: input.verificationStatus,
        reviewedBy: actorId,
        reviewedAt: new Date(),
        rejectionReason:
          input.verificationStatus === 'rejected' ? (input.rejectionReason?.trim() || 'Verification rejected') : null,
      },
      include: { user: { select: { name: true, email: true } } },
    });

    await recordAudit(
      {
        actorId,
        action: input.verificationStatus === 'approved' ? 'LAWYER_APPROVED' : 'LAWYER_REJECTED',
        targetType: 'lawyer_profile',
        targetId: profileId,
        correlationId,
        metadata: {
          lawyerUserId: existing.userId,
          enrolmentNumber: existing.enrolmentNumber,
          rejectionReason: saved.rejectionReason,
        },
      },
      tx,
    );

    return saved;
  });

  invalidateAuthUserCache(existing.userId);
  return mapLawyerProfile(updated);
}
