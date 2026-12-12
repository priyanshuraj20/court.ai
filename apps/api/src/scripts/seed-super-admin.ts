import { prisma } from '../config/db.js';
import { getEnv } from '../config/env.js';
import { logger } from '../config/logger.js';
import { recordAudit } from '../modules/audit/audit.service.js';
import { hashPassword } from '../utils/crypto.js';

async function seedSuperAdmin(): Promise<void> {
  const env = getEnv();
  const email = env.SUPER_ADMIN_EMAIL.trim().toLowerCase();
  const passwordHash = await hashPassword(env.SUPER_ADMIN_PASSWORD);

  const existing = await prisma.user.findFirst({
    where: { email: { equals: email, mode: 'insensitive' } },
  });

  if (existing) {
    if (existing.globalRole !== 'SUPER_ADMIN') {
      throw new Error(`User ${email} already exists with role ${existing.globalRole}`);
    }
    await prisma.user.update({
      where: { id: existing.id },
      data: {
        name: env.SUPER_ADMIN_NAME,
        passwordHash,
        status: 'active',
      },
    });
    logger.info({ userId: existing.id, email }, 'Updated existing Super Admin account');
    return;
  }

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        name: env.SUPER_ADMIN_NAME,
        email,
        passwordHash,
        globalRole: 'SUPER_ADMIN',
        status: 'active',
      },
    });
    await recordAudit(
      {
        actorId: user.id,
        action: 'SUPER_ADMIN_SEEDED',
        targetType: 'user',
        targetId: user.id,
        metadata: { email },
      },
      tx,
    );
    return user;
  });

  logger.info({ userId: created.id, email }, 'Seeded pre-provisioned Super Admin account');
}

seedSuperAdmin()
  .catch((err) => {
    logger.error({ err }, 'Failed to seed Super Admin');
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
