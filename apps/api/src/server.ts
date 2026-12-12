import { createApp } from './app.js';
import { prisma } from './config/db.js';
import { getEnv } from './config/env.js';
import { logger } from './config/logger.js';

async function start(): Promise<void> {
  const env = getEnv();
  await prisma.$connect();
  const app = createApp();

  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, 'COURT AI API server started');
  });

  const shutdown = async () => {
    logger.info('Shutting down API server');
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  logger.error({ err }, 'Failed to start API server');
  process.exit(1);
});
