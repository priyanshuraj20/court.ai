import crypto from 'node:crypto';
import type { AuthSessionDTO, AuthUserDTO } from '@court-ai/shared-types';
import { prisma } from '../../config/db.js';
import { getEnv } from '../../config/env.js';
import { resolveAuthUser } from '../../middleware/auth.js';
import {
  generateRandomToken,
  hashPassword,
  hashToken,
  normalizeLicenseKey,
  signAccessToken,
  verifyPassword,
} from '../../utils/crypto.js';
import { BadRequestError, ConflictError, ForbiddenError, UnauthorizedError } from '../../utils/errors.js';
import { recordAudit } from '../audit/audit.service.js';
import type {
  AcceptInvitationInput,
  LoginInput,
  RegisterCitizenInput,
  RegisterLawyerInput,
  RegisterWithLicenseInput,
} from './auth.schemas.js';

export interface AuthSessionWithRefresh {
  session: AuthSessionDTO;
  refreshToken: string;
}

function getRefreshExpiryDate(): Date {
  const env = getEnv();
  return new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
}

async function issueSession(user: AuthUserDTO, familyId?: string): Promise<AuthSessionWithRefresh> {
  const rawRefresh = generateRandomToken(48);
  const refreshHash = hashToken(rawRefresh);
  const tokenFamily = familyId ?? crypto.randomUUID();

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: refreshHash,
      familyId: tokenFamily,
      expiresAt: getRefreshExpiryDate(),
    },
  });

  const accessToken = signAccessToken({
    sub: user.id,
    role: user.role,
    courtId: user.courtId,
  });

  return {
    session: { accessToken, user },
    refreshToken: rawRefresh,
  };
}

function buildAuthUserFromRecord(user: {
  id: string;
  name: string;
  email: string;
  status: string;
  globalRole: 'NONE' | 'SUPER_ADMIN' | 'LAWYER' | 'CITIZEN';
  preferredLanguage: AuthUserDTO['preferredLanguage'];
  userCourtRoles: Array<{
    courtId: string;
    role: AuthUserDTO['role'];
    court: { name: string; status: string };
  }>;
}): AuthUserDTO | null {
  if (user.status !== 'active') return null;

  if (user.globalRole !== 'NONE') {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.globalRole,
      courtId: null,
      courtName: null,
      preferredLanguage: user.preferredLanguage,
      status: user.status,
    };
  }

  const courtRole = user.userCourtRoles[0];
  if (!courtRole || courtRole.court.status !== 'active') {
    return null;
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: courtRole.role,
    courtId: courtRole.courtId,
    courtName: courtRole.court.name,
    preferredLanguage: user.preferredLanguage,
    status: user.status,
  };
}

export async function login(input: LoginInput, correlationId?: string): Promise<AuthSessionWithRefresh> {
  const userRecord = await prisma.user.findFirst({
    where: { email: { equals: input.email.trim(), mode: 'insensitive' } },
    include: {
      userCourtRoles: {
        where: { status: 'active' },
        include: { court: true },
        orderBy: { createdAt: 'asc' },
        take: 1,
      },
    },
  });

  if (!userRecord) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const validPassword = await verifyPassword(userRecord.passwordHash, input.password);
  if (!validPassword) {
    throw new UnauthorizedError('Invalid email or password');
  }

  if (userRecord.status !== 'active') {
    throw new ForbiddenError('Your account has been deactivated');
  }

  const authUser = buildAuthUserFromRecord(userRecord);
  if (!authUser) {
    throw new ForbiddenError('Your court organisation or role is currently inactive');
  }

  const [result] = await Promise.all([
    issueSession(authUser),
    recordAudit({
      actorId: authUser.id,
      courtId: authUser.courtId,
      action: 'AUTH_LOGIN',
      targetType: 'user',
      targetId: authUser.id,
      correlationId,
    }),
  ]);

  return result;
}

export async function refreshSession(rawRefreshToken: string | undefined): Promise<AuthSessionWithRefresh> {
  if (!rawRefreshToken) {
    throw new UnauthorizedError('Refresh token missing');
  }

  const tokenHash = hashToken(rawRefreshToken);
  const existing = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: {
      user: {
        include: {
          userCourtRoles: {
            where: { status: 'active' },
            include: { court: true },
            orderBy: { createdAt: 'asc' },
            take: 1,
          },
        },
      },
    },
  });

  if (!existing) {
    throw new UnauthorizedError('Invalid refresh token');
  }

  // Reuse detection: revoke entire token family if a rotated/revoked token is replayed
  if (existing.revokedAt) {
    await prisma.refreshToken.updateMany({
      where: { familyId: existing.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw new UnauthorizedError('Refresh token was revoked');
  }

  if (existing.expiresAt <= new Date()) {
    throw new UnauthorizedError('Refresh token expired');
  }

  const authUser = buildAuthUserFromRecord(existing.user);
  if (!authUser) {
    await prisma.refreshToken.updateMany({
      where: { familyId: existing.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw new UnauthorizedError('Account or court is inactive');
  }

  const newRawRefresh = generateRandomToken(48);
  const newRefreshHash = hashToken(newRawRefresh);
  const newTokenId = crypto.randomUUID();

  await prisma.$transaction(async (tx) => {
    const updated = await tx.refreshToken.updateMany({
      where: { id: existing.id, revokedAt: null },
      data: { revokedAt: new Date(), replacedById: newTokenId },
    });
    if (updated.count !== 1) {
      throw new UnauthorizedError('Refresh token rotation conflict');
    }
    await tx.refreshToken.create({
      data: {
        id: newTokenId,
        userId: authUser.id,
        tokenHash: newRefreshHash,
        familyId: existing.familyId,
        expiresAt: getRefreshExpiryDate(),
      },
    });
  });

  const accessToken = signAccessToken({
    sub: authUser.id,
    role: authUser.role,
    courtId: authUser.courtId,
  });

  return {
    session: { accessToken, user: authUser },
    refreshToken: newRawRefresh,
  };
}

export async function logout(rawRefreshToken: string | undefined): Promise<void> {
  if (!rawRefreshToken) return;
  const tokenHash = hashToken(rawRefreshToken);
  const existing = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    select: { id: true, userId: true, revokedAt: true },
  });
  if (!existing) return;

  if (!existing.revokedAt) {
    await prisma.refreshToken.update({
      where: { id: existing.id },
      data: { revokedAt: new Date() },
    });
  }

  const authUser = await resolveAuthUser(existing.userId);
  await recordAudit({
    actorId: existing.userId,
    courtId: authUser?.courtId ?? null,
    action: 'AUTH_LOGOUT',
    targetType: 'user',
    targetId: existing.userId,
  });
}

export async function acceptCourtAdminInvitation(
  input: AcceptInvitationInput,
  correlationId?: string,
): Promise<AuthSessionWithRefresh> {
  const tokenHash = hashToken(input.token);
  const normalizedEmail = input.email.trim().toLowerCase();
  const passwordHash = await hashPassword(input.password);

  const createdUserId = await prisma.$transaction(async (tx) => {
    // Atomic conditional consume prevents concurrent double-redemption
    const consumed = await tx.$queryRaw<Array<{ id: string; court_id: string; email: string }>>`
      UPDATE "court_invitations" ci
      SET "used_at" = NOW()
      FROM "courts" c
      WHERE ci."court_id" = c."id"
        AND ci."token_hash" = ${tokenHash}
        AND ci."used_at" IS NULL
        AND ci."revoked_at" IS NULL
        AND ci."expires_at" > NOW()
        AND LOWER(ci."email") = ${normalizedEmail}
        AND c."status" = 'active'
      RETURNING ci."id", ci."court_id", ci."email"
    `;

    const invite = consumed[0];
    if (!invite) {
      throw new BadRequestError(
        'Invitation is invalid, expired, revoked, already used, or does not match the email/court.',
      );
    }

    const existingUser = await tx.user.findFirst({
      where: { email: { equals: normalizedEmail, mode: 'insensitive' } },
      select: { id: true },
    });
    if (existingUser) {
      throw new ConflictError('An account with this email already exists');
    }

    const user = await tx.user.create({
      data: {
        name: input.name.trim(),
        email: normalizedEmail,
        passwordHash,
        globalRole: 'NONE',
        status: 'active',
      },
    });

    await tx.userCourtRole.create({
      data: {
        userId: user.id,
        courtId: invite.court_id,
        role: 'COURT_ADMIN',
        status: 'active',
      },
    });

    await tx.courtInvitation.update({
      where: { id: invite.id },
      data: { acceptedByUserId: user.id },
    });

    await recordAudit(
      {
        actorId: user.id,
        courtId: invite.court_id,
        action: 'COURT_ADMIN_INVITATION_ACCEPTED',
        targetType: 'court_invitation',
        targetId: invite.id,
        correlationId,
        metadata: { email: normalizedEmail },
      },
      tx,
    );

    return user.id;
  });

  const authUser = await resolveAuthUser(createdUserId);
  if (!authUser) {
    throw new ForbiddenError('Created user could not be resolved');
  }
  return issueSession(authUser);
}

export async function registerWithLicense(
  input: RegisterWithLicenseInput,
  correlationId?: string,
): Promise<AuthSessionWithRefresh> {
  const keyHash = hashToken(normalizeLicenseKey(input.licenseKey));
  const normalizedEmail = input.email.trim().toLowerCase();
  const passwordHash = await hashPassword(input.password);

  const createdUserId = await prisma.$transaction(async (tx) => {
    const consumed = await tx.$queryRaw<
      Array<{ id: string; court_id: string; role: 'JUDGE' | 'COURT_STAFF'; intended_email: string }>
    >`
      UPDATE "licenses" l
      SET "used_at" = NOW()
      FROM "courts" c
      WHERE l."court_id" = c."id"
        AND l."key_hash" = ${keyHash}
        AND l."used_at" IS NULL
        AND l."revoked_at" IS NULL
        AND l."expires_at" > NOW()
        AND LOWER(l."intended_email") = ${normalizedEmail}
        AND l."role" IN ('JUDGE', 'COURT_STAFF')
        AND c."status" = 'active'
      RETURNING l."id", l."court_id", l."role"::text AS "role", l."intended_email"
    `;

    const license = consumed[0];
    if (!license) {
      throw new BadRequestError(
        'License key is invalid, expired, revoked, already used, or does not match your email.',
      );
    }

    const existingUser = await tx.user.findFirst({
      where: { email: { equals: normalizedEmail, mode: 'insensitive' } },
      select: { id: true },
    });
    if (existingUser) {
      throw new ConflictError('An account with this email already exists');
    }

    const user = await tx.user.create({
      data: {
        name: input.name.trim(),
        email: normalizedEmail,
        passwordHash,
        globalRole: 'NONE',
        status: 'active',
      },
    });

    await tx.userCourtRole.create({
      data: {
        userId: user.id,
        courtId: license.court_id,
        role: license.role,
        status: 'active',
      },
    });

    await tx.license.update({
      where: { id: license.id },
      data: { redeemedByUserId: user.id },
    });

    await recordAudit(
      {
        actorId: user.id,
        courtId: license.court_id,
        action: 'LICENSE_REDEEMED',
        targetType: 'license',
        targetId: license.id,
        correlationId,
        metadata: { role: license.role, email: normalizedEmail },
      },
      tx,
    );

    return user.id;
  });

  const authUser = await resolveAuthUser(createdUserId);
  if (!authUser) {
    throw new ForbiddenError('Created user could not be resolved');
  }
  return issueSession(authUser);
}

export async function registerLawyer(
  input: RegisterLawyerInput,
  correlationId?: string,
): Promise<AuthSessionWithRefresh> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const enrolmentNumber = input.enrolmentNumber.trim().toUpperCase();
  const passwordHash = await hashPassword(input.password);

  const createdUserId = await prisma.$transaction(async (tx) => {
    const existingEmail = await tx.user.findFirst({
      where: { email: { equals: normalizedEmail, mode: 'insensitive' } },
      select: { id: true },
    });
    if (existingEmail) {
      throw new ConflictError('An account with this email already exists');
    }

    const existingEnrolment = await tx.lawyerProfile.findFirst({
      where: { enrolmentNumber: { equals: enrolmentNumber, mode: 'insensitive' } },
      select: { id: true },
    });
    if (existingEnrolment) {
      throw new ConflictError('A lawyer with this Bar Council enrolment number already exists');
    }

    const user = await tx.user.create({
      data: {
        name: input.name.trim(),
        email: normalizedEmail,
        passwordHash,
        globalRole: 'LAWYER',
        status: 'active',
      },
    });

    const profile = await tx.lawyerProfile.create({
      data: {
        userId: user.id,
        enrolmentNumber,
        verificationStatus: 'pending',
      },
    });

    await recordAudit(
      {
        actorId: user.id,
        action: 'LAWYER_REGISTERED',
        targetType: 'lawyer_profile',
        targetId: profile.id,
        correlationId,
        metadata: { email: normalizedEmail, enrolmentNumber },
      },
      tx,
    );

    return user.id;
  });

  const authUser = await resolveAuthUser(createdUserId);
  if (!authUser) {
    throw new ForbiddenError('Created user could not be resolved');
  }
  return issueSession(authUser);
}

export async function registerCitizen(
  input: RegisterCitizenInput,
  correlationId?: string,
): Promise<AuthSessionWithRefresh> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const passwordHash = await hashPassword(input.password);

  const createdUserId = await prisma.$transaction(async (tx) => {
    const existingEmail = await tx.user.findFirst({
      where: { email: { equals: normalizedEmail, mode: 'insensitive' } },
      select: { id: true },
    });
    if (existingEmail) {
      throw new ConflictError('An account with this email already exists');
    }

    const user = await tx.user.create({
      data: {
        name: input.name.trim(),
        email: normalizedEmail,
        passwordHash,
        globalRole: 'CITIZEN',
        status: 'active',
        preferredLanguage: input.preferredLanguage ?? 'en',
      },
    });

    await recordAudit(
      {
        actorId: user.id,
        action: 'CITIZEN_REGISTERED',
        targetType: 'user',
        targetId: user.id,
        correlationId,
        metadata: { email: normalizedEmail, preferredLanguage: user.preferredLanguage },
      },
      tx,
    );

    return user.id;
  });

  const authUser = await resolveAuthUser(createdUserId);
  if (!authUser) {
    throw new ForbiddenError('Created user could not be resolved');
  }
  return issueSession(authUser);
}
