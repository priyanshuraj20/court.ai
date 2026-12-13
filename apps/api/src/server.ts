import { createApp } from './app.js';
import { prisma } from './config/db.js';
import { getEnv } from './config/env.js';
import { logger } from './config/logger.js';
import { closeDocumentIngestionQueue } from './config/queue.js';
import { closeSocketServer, initSocketServer } from './config/socket.js';
import { startDocumentIngestionWorker } from './worker.js';

async function start(): Promise<void> {
  const env = getEnv();
  await prisma.$connect();
  const app = createApp();

  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, 'COURT AI API server started');
  });

  initSocketServer(server);
  const worker = env.NODE_ENV !== 'test' ? startDocumentIngestionWorker() : null;

  const shutdown = async () => {
    logger.info('Shutting down API server');
    if (worker) {
      await worker.close();
    }
    await closeDocumentIngestionQueue();
    await closeSocketServer();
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
