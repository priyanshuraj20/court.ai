import type { Prisma } from '@prisma/client';
import type {
  CourtAdminDashboardDTO,
  CourtUserDTO,
  EntityStatus,
  LicenseRole,
  PaginationMeta,
} from '@court-ai/shared-types';
import { prisma } from '../../config/db.js';
import { invalidateAuthUserCache } from '../../middleware/auth.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../../utils/errors.js';
import { listAuditLogs, recordAudit } from '../audit/audit.service.js';

export async function getCourtAdminDashboard(courtId: string): Promise<CourtAdminDashboardDTO> {
  const now = new Date();
  const [
    court,
    totalJudges,
    activeJudges,
    totalStaff,
    activeStaff,
    pendingLicenses,
    expiredLicenses,
    auditPage,
  ] = await Promise.all([
    prisma.court.findUnique({ where: { id: courtId } }),
    prisma.userCourtRole.count({ where: { courtId, role: 'JUDGE' } }),
    prisma.userCourtRole.count({
      where: { courtId, role: 'JUDGE', status: 'active', user: { status: 'active' } },
    }),
    prisma.userCourtRole.count({ where: { courtId, role: 'COURT_STAFF' } }),
    prisma.userCourtRole.count({
      where: { courtId, role: 'COURT_STAFF', status: 'active', user: { status: 'active' } },
    }),
    prisma.license.count({
      where: { courtId, usedAt: null, revokedAt: null, expiresAt: { gt: now } },
    }),
    prisma.license.count({
      where: { courtId, usedAt: null, revokedAt: null, expiresAt: { lte: now } },
    }),
    listAuditLogs({ page: 1, pageSize: 10, courtId }),
  ]);

  if (!court) {
    throw new NotFoundError('Court not found');
  }

  const activeUsers = activeJudges + activeStaff;
  const totalUsers = totalJudges + totalStaff;

  return {
    court: {
      id: court.id,
      name: court.name,
      code: court.code,
      location: court.location,
      status: court.status,
    },
    counts: {
      totalJudges,
      activeJudges,
      totalStaff,
      activeStaff,
      activeUsers,
      inactiveUsers: totalUsers - activeUsers,
      pendingLicenses,
      expiredLicenses,
    },
    recentAuditLogs: auditPage.items,
  };
}

export async function listCourtUsers(
  courtId: string,
  params: {
    page: number;
    pageSize: number;
    role?: LicenseRole;
    status?: EntityStatus;
    search?: string;
  },
): Promise<{ items: CourtUserDTO[]; meta: PaginationMeta }> {
  const where: Prisma.UserCourtRoleWhereInput = {
    courtId,
    role: params.role ? params.role : { in: ['JUDGE', 'COURT_STAFF'] },
    ...(params.status ? { status: params.status } : {}),
    ...(params.search
      ? {
          user: {
            OR: [
              { name: { contains: params.search, mode: 'insensitive' } },
              { email: { contains: params.search, mode: 'insensitive' } },
            ],
          },
        }
      : {}),
  };

  const skip = (params.page - 1) * params.pageSize;

  const [total, rows] = await Promise.all([
    prisma.userCourtRole.count({ where }),
    prisma.userCourtRole.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            status: true,
            createdAt: true,
            updatedAt: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: params.pageSize,
    }),
  ]);

  const items: CourtUserDTO[] = rows.map((row) => ({
    id: row.user.id,
    name: row.user.name,
    email: row.user.email,
    role: row.role as LicenseRole,
    status: row.status === 'active' && row.user.status === 'active' ? 'active' : 'inactive',
    createdAt: row.user.createdAt.toISOString(),
    updatedAt: row.user.updatedAt.toISOString(),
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

export async function setCourtUserStatus(
  courtId: string,
  targetUserId: string,
  nextStatus: EntityStatus,
  actorId: string,
  correlationId?: string,
): Promise<CourtUserDTO> {
  if (targetUserId === actorId) {
    throw new ForbiddenError('You cannot modify your own account status');
  }

  const membership = await prisma.userCourtRole.findUnique({
    where: { userId_courtId: { userId: targetUserId, courtId } },
    include: { user: true },
  });

  if (!membership) {
    throw new NotFoundError('User not found in your court');
  }

  if (membership.role !== 'JUDGE' && membership.role !== 'COURT_STAFF') {
    throw new ForbiddenError('Court Admin can manage only Judge and Court Staff accounts');
  }

  const currentEffective: EntityStatus =
    membership.status === 'active' && membership.user.status === 'active' ? 'active' : 'inactive';

  if (currentEffective === nextStatus) {
    throw new ConflictError(`User is already ${nextStatus}`);
  }

  const updated = await prisma.$transaction(async (tx) => {
    const updatedUser = await tx.user.update({
      where: { id: targetUserId },
      data: { status: nextStatus },
    });

    await tx.userCourtRole.update({
      where: { id: membership.id },
      data: { status: nextStatus },
    });

    if (nextStatus === 'inactive') {
      await tx.refreshToken.updateMany({
        where: { userId: targetUserId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    await recordAudit(
      {
        actorId,
        courtId,
        action: nextStatus === 'active' ? 'COURT_USER_ACTIVATED' : 'COURT_USER_DEACTIVATED',
        targetType: 'user',
        targetId: targetUserId,
        correlationId,
        metadata: { role: membership.role, email: updatedUser.email },
      },
      tx,
    );

    return updatedUser;
  });

  invalidateAuthUserCache(targetUserId);

  return {
    id: updated.id,
    name: updated.name,
    email: updated.email,
    role: membership.role as LicenseRole,
    status: nextStatus,
    createdAt: updated.createdAt.toISOString(),
    updatedAt: updated.updatedAt.toISOString(),
  };
}
