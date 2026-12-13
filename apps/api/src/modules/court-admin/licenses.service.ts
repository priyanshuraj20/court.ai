import type { Prisma } from '@prisma/client';
import type {
  CreateLicenseResponseDTO,
  EmailDeliveryStatusDTO,
  LicenseDTO,
  LicenseRole,
  LicenseStatus,
  PaginationMeta,
} from '@court-ai/shared-types';
import { prisma } from '../../config/db.js';
import { getEnv } from '../../config/env.js';
import { enqueueEmailDelivery } from '../../config/queue.js';
import { generateLicenseKey, hashToken, normalizeLicenseKey } from '../../utils/crypto.js';
import { BadRequestError, ConflictError, NotFoundError } from '../../utils/errors.js';
import { recordAudit } from '../audit/audit.service.js';
import type { CreateLicenseInput } from './court-admin.schemas.js';

function computeLicenseStatus(row: {
  usedAt: Date | null;
  revokedAt: Date | null;
  expiresAt: Date;
}): LicenseStatus {
  if (row.usedAt) return 'accepted';
  if (row.revokedAt) return 'revoked';
  if (row.expiresAt <= new Date()) return 'expired';
  return 'pending';
}

function mapLicense(row: {
  id: string;
  courtId: string;
  court: { name: string };
  role: 'COURT_ADMIN' | 'COURT_STAFF' | 'JUDGE';
  intendedEmail: string;
  expiresAt: Date;
  usedAt: Date | null;
  revokedAt: Date | null;
  redeemedByUserId: string | null;
  createdAt: Date;
}): LicenseDTO {
  return {
    id: row.id,
    courtId: row.courtId,
    courtName: row.court.name,
    role: row.role as LicenseRole,
    intendedEmail: row.intendedEmail,
    status: computeLicenseStatus(row),
    expiresAt: row.expiresAt.toISOString(),
    usedAt: row.usedAt ? row.usedAt.toISOString() : null,
    revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
    redeemedByUserId: row.redeemedByUserId,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function createLicense(
  courtId: string,
  input: CreateLicenseInput,
  actorId: string,
  correlationId?: string,
): Promise<CreateLicenseResponseDTO> {
  const court = await prisma.court.findUnique({ where: { id: courtId } });
  if (!court || court.status !== 'active') {
    throw new BadRequestError('Your court organisation is inactive or unavailable');
  }

  const normalizedEmail = input.intendedEmail.trim().toLowerCase();
  const existingUser = await prisma.user.findFirst({
    where: { email: { equals: normalizedEmail, mode: 'insensitive' } },
    select: { id: true },
  });
  if (existingUser) {
    throw new ConflictError('A user account with this email already exists');
  }

  const formattedKey = generateLicenseKey();
  const keyHash = hashToken(normalizeLicenseKey(formattedKey));
  const expiresAt = new Date(Date.now() + input.expiresInHours * 60 * 60 * 1000);
  const now = new Date();

  const license = await prisma.$transaction(async (tx) => {
    const existingPending = await tx.license.findFirst({
      where: {
        courtId,
        role: input.role,
        intendedEmail: { equals: normalizedEmail, mode: 'insensitive' },
        usedAt: null,
        revokedAt: null,
      },
    });

    if (existingPending) {
      if (existingPending.expiresAt > now) {
        throw new ConflictError(
          `An active pending ${input.role === 'JUDGE' ? 'Judge' : 'Court Staff'} license already exists for this email`,
        );
      }
      // Cleanly close out already-expired unrevoked license so a fresh one can be issued
      await tx.license.update({
        where: { id: existingPending.id },
        data: { revokedAt: now },
      });
    }

    const created = await tx.license.create({
      data: {
        keyHash,
        courtId,
        role: input.role,
        intendedEmail: normalizedEmail,
        expiresAt,
        createdBy: actorId,
      },
      include: { court: { select: { name: true } } },
    });

    await recordAudit(
      {
        actorId,
        courtId,
        action: input.role === 'JUDGE' ? 'JUDGE_LICENSE_CREATED' : 'STAFF_LICENSE_CREATED',
        targetType: 'license',
        targetId: created.id,
        correlationId,
        metadata: {
          role: input.role,
          intendedEmail: normalizedEmail,
          expiresAt: expiresAt.toISOString(),
        },
      },
      tx,
    );

    return created;
  });

  const env = getEnv();
  const registerUrl = `${env.APP_BASE_URL}/register/license?key=${encodeURIComponent(formattedKey)}&email=${encodeURIComponent(normalizedEmail)}`;

  let emailDelivery: EmailDeliveryStatusDTO;
  if (!env.EMAIL_ENABLED) {
    emailDelivery = { sent: false, queued: false, status: 'disabled', provider: 'disabled' };
  } else {
    try {
      await enqueueEmailDelivery({
        to: normalizedEmail,
        recipientRole: input.role,
        courtName: license.court.name,
        actionUrl: registerUrl,
        oneTimeSecret: formattedKey,
        expiresAtIso: expiresAt.toISOString(),
        idempotencyKey: `license-${license.id}`,
        correlationId,
      });
      emailDelivery = { sent: false, queued: true, status: 'queued', provider: 'smtp' };
    } catch {
      emailDelivery = {
        sent: false,
        queued: false,
        status: 'failed',
        provider: 'smtp',
        reason: 'Email queue unavailable. Share the one-time license key manually.',
      };
    }
  }

  return {
    license: mapLicense(license),
    oneTimeKey: formattedKey,
    registerUrl,
    emailDelivery,
  };
}

export async function listLicenses(
  courtId: string,
  params: {
    page: number;
    pageSize: number;
    role?: LicenseRole;
    status?: LicenseStatus;
    search?: string;
  },
): Promise<{ items: LicenseDTO[]; meta: PaginationMeta }> {
  const now = new Date();
  const statusWhere: Prisma.LicenseWhereInput =
    params.status === 'accepted'
      ? { usedAt: { not: null } }
      : params.status === 'revoked'
        ? { usedAt: null, revokedAt: { not: null } }
        : params.status === 'expired'
          ? { usedAt: null, revokedAt: null, expiresAt: { lte: now } }
          : params.status === 'pending'
            ? { usedAt: null, revokedAt: null, expiresAt: { gt: now } }
            : {};

  const where: Prisma.LicenseWhereInput = {
    courtId,
    ...(params.role ? { role: params.role } : {}),
    ...(params.search ? { intendedEmail: { contains: params.search, mode: 'insensitive' } } : {}),
    ...statusWhere,
  };

  const skip = (params.page - 1) * params.pageSize;

  const [total, rows] = await Promise.all([
    prisma.license.count({ where }),
    prisma.license.findMany({
      where,
      include: { court: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      skip,
      take: params.pageSize,
    }),
  ]);

  return {
    items: rows.map(mapLicense),
    meta: {
      page: params.page,
      pageSize: params.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / params.pageSize)),
    },
  };
}

export async function revokeLicense(
  courtId: string,
  licenseId: string,
  actorId: string,
  correlationId?: string,
): Promise<LicenseDTO> {
  const existing = await prisma.license.findFirst({
    where: { id: licenseId, courtId },
    include: { court: { select: { name: true } } },
  });

  if (!existing) {
    throw new NotFoundError('License not found in your court');
  }
  if (existing.usedAt) {
    throw new ConflictError('Accepted licenses cannot be revoked');
  }
  if (existing.revokedAt) {
    throw new ConflictError('License is already revoked');
  }

  const revoked = await prisma.$transaction(async (tx) => {
    const updated = await tx.license.update({
      where: { id: licenseId },
      data: { revokedAt: new Date() },
      include: { court: { select: { name: true } } },
    });

    await recordAudit(
      {
        actorId,
        courtId,
        action: 'LICENSE_REVOKED',
        targetType: 'license',
        targetId: updated.id,
        correlationId,
        metadata: { role: updated.role, intendedEmail: updated.intendedEmail },
      },
      tx,
    );

    return updated;
  });

  return mapLicense(revoked);
}
