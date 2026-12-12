import type { Prisma } from '@prisma/client';
import type {
  CourtDTO,
  CourtInvitationDTO,
  CreateInvitationResponseDTO,
  InvitationStatus,
  PaginationMeta,
  SuperAdminDashboardDTO,
} from '@court-ai/shared-types';
import { prisma } from '../../config/db.js';
import { getEnv } from '../../config/env.js';
import { generateRandomToken, hashToken } from '../../utils/crypto.js';
import { BadRequestError, ConflictError, NotFoundError } from '../../utils/errors.js';
import { listAuditLogs, recordAudit } from '../audit/audit.service.js';
import type { CreateCourtInput, CreateInvitationInput, UpdateCourtInput } from './courts.schemas.js';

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

function computeInvitationStatus(inv: {
  usedAt: Date | null;
  revokedAt: Date | null;
  expiresAt: Date;
}): InvitationStatus {
  if (inv.usedAt) return 'accepted';
  if (inv.revokedAt) return 'revoked';
  if (inv.expiresAt <= new Date()) return 'expired';
  return 'pending';
}

function mapInvitation(row: {
  id: string;
  courtId: string;
  court: { name: string };
  email: string;
  expiresAt: Date;
  usedAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
}): CourtInvitationDTO {
  return {
    id: row.id,
    courtId: row.courtId,
    courtName: row.court.name,
    email: row.email,
    status: computeInvitationStatus(row),
    expiresAt: row.expiresAt.toISOString(),
    usedAt: row.usedAt ? row.usedAt.toISOString() : null,
    revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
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

  return mapCourt(deactivated);
}

export async function createCourtAdminInvitation(
  input: CreateInvitationInput,
  actorId: string,
  correlationId?: string,
): Promise<CreateInvitationResponseDTO> {
  const court = await prisma.court.findUnique({ where: { id: input.courtId } });
  if (!court) {
    throw new NotFoundError('Court not found');
  }
  if (court.status !== 'active') {
    throw new BadRequestError('Cannot invite a Court Admin to an inactive court');
  }

  const normalizedEmail = input.email.trim().toLowerCase();
  const rawToken = generateRandomToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + input.expiresInHours * 60 * 60 * 1000);

  const invitation = await prisma.$transaction(async (tx) => {
    const inv = await tx.courtInvitation.create({
      data: {
        tokenHash,
        courtId: court.id,
        email: normalizedEmail,
        expiresAt,
        createdBy: actorId,
      },
      include: { court: { select: { name: true } } },
    });

    await recordAudit(
      {
        actorId,
        courtId: court.id,
        action: 'COURT_ADMIN_INVITED',
        targetType: 'court_invitation',
        targetId: inv.id,
        correlationId,
        metadata: { email: normalizedEmail, expiresAt: expiresAt.toISOString() },
      },
      tx,
    );
    return inv;
  });

  const env = getEnv();
  const inviteUrl = `${env.APP_BASE_URL}/accept-invitation?token=${encodeURIComponent(rawToken)}&email=${encodeURIComponent(normalizedEmail)}`;

  return {
    invitation: mapInvitation(invitation),
    oneTimeToken: rawToken,
    inviteUrl,
  };
}

export async function listCourtInvitations(params: {
  page: number;
  pageSize: number;
  courtId?: string;
}): Promise<{ items: CourtInvitationDTO[]; meta: PaginationMeta }> {
  const where: Prisma.CourtInvitationWhereInput = {
    ...(params.courtId ? { courtId: params.courtId } : {}),
  };
  const skip = (params.page - 1) * params.pageSize;

  const [total, rows] = await Promise.all([
    prisma.courtInvitation.count({ where }),
    prisma.courtInvitation.findMany({
      where,
      include: { court: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      skip,
      take: params.pageSize,
    }),
  ]);

  return {
    items: rows.map(mapInvitation),
    meta: {
      page: params.page,
      pageSize: params.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / params.pageSize)),
    },
  };
}

export async function revokeCourtInvitation(
  invitationId: string,
  actorId: string,
  correlationId?: string,
): Promise<CourtInvitationDTO> {
  const existing = await prisma.courtInvitation.findUnique({
    where: { id: invitationId },
    include: { court: { select: { name: true } } },
  });
  if (!existing) {
    throw new NotFoundError('Invitation not found');
  }
  if (existing.usedAt) {
    throw new ConflictError('Accepted invitations cannot be revoked');
  }
  if (existing.revokedAt) {
    throw new ConflictError('Invitation is already revoked');
  }

  const revoked = await prisma.$transaction(async (tx) => {
    const inv = await tx.courtInvitation.update({
      where: { id: invitationId },
      data: { revokedAt: new Date() },
      include: { court: { select: { name: true } } },
    });

    await recordAudit(
      {
        actorId,
        courtId: inv.courtId,
        action: 'COURT_ADMIN_INVITATION_REVOKED',
        targetType: 'court_invitation',
        targetId: inv.id,
        correlationId,
      },
      tx,
    );
    return inv;
  });

  return mapInvitation(revoked);
}
