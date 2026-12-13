import type { Prisma } from '@prisma/client';
import type {
  CourtInvitationDTO,
  CreateInvitationResponseDTO,
  EmailDeliveryStatusDTO,
  InvitationStatus,
  PaginationMeta,
} from '@court-ai/shared-types';
import { prisma } from '../../config/db.js';
import { getEnv } from '../../config/env.js';
import { enqueueEmailDelivery } from '../../config/queue.js';
import { generateRandomToken, hashToken } from '../../utils/crypto.js';
import { BadRequestError, ConflictError, NotFoundError } from '../../utils/errors.js';
import { recordAudit } from '../audit/audit.service.js';
import type { CreateInvitationInput } from './courts.schemas.js';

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

  let emailDelivery: EmailDeliveryStatusDTO;
  if (!env.EMAIL_ENABLED) {
    emailDelivery = { sent: false, queued: false, status: 'disabled', provider: 'disabled' };
  } else {
    try {
      await enqueueEmailDelivery({
        to: normalizedEmail,
        recipientRole: 'COURT_ADMIN',
        courtName: court.name,
        actionUrl: inviteUrl,
        oneTimeSecret: rawToken,
        expiresAtIso: expiresAt.toISOString(),
        idempotencyKey: `invite-${invitation.id}`,
        correlationId,
      });
      emailDelivery = { sent: false, queued: true, status: 'queued', provider: 'smtp' };
    } catch {
      emailDelivery = {
        sent: false,
        queued: false,
        status: 'failed',
        provider: 'smtp',
        reason: 'Email queue unavailable. Share the one-time invitation link manually.',
      };
    }
  }

  return {
    invitation: mapInvitation(invitation),
    oneTimeToken: rawToken,
    inviteUrl,
    emailDelivery,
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
