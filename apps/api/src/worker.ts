import { Worker } from 'bullmq';
import { prisma } from './config/db.js';
import { logger } from './config/logger.js';
import {
  DOCUMENT_INGESTION_QUEUE,
  getRedisConnectionOptions,
  type DocumentIngestionJobData,
} from './config/queue.js';
import { processDocumentIngestionJob } from './workers/document-ingestion.processor.js';

export function startDocumentIngestionWorker(): Worker<DocumentIngestionJobData> {
  const worker = new Worker<DocumentIngestionJobData>(
    DOCUMENT_INGESTION_QUEUE,
    processDocumentIngestionJob,
    {
      connection: getRedisConnectionOptions(),
      concurrency: 2,
      // Reduce idle Redis polling commands on managed free-tier Redis (e.g. Upstash)
      drainDelay: 30_000,
      stalledInterval: 60_000,
    },
  );

  worker.on('failed', (job, err) => {
    logger.error(
      { jobId: job?.id, documentId: job?.data?.documentId, err },
      'Document ingestion job failed',
    );
  });

  return worker;
}

// Allow running as standalone worker process: `tsx src/worker.ts`
const isDirectExecution =
  process.argv[1]?.endsWith('worker.ts') || process.argv[1]?.endsWith('worker.js');

if (isDirectExecution) {
  prisma
    .$connect()
    .then(() => {
      const worker = startDocumentIngestionWorker();
      logger.info('COURT AI standalone BullMQ worker started');
      const shutdown = async () => {
        await worker.close();
        await prisma.$disconnect();
        process.exit(0);
      };
      process.on('SIGINT', shutdown);
      process.on('SIGTERM', shutdown);
    })
    .catch((err) => {
      logger.error({ err }, 'Failed to start BullMQ worker');
      process.exit(1);
    });
}
