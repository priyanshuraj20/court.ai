import { Worker } from 'bullmq';
import { prisma } from './config/db.js';
import { logger } from './config/logger.js';
import {
  AUDIO_TRANSCRIPTION_QUEUE,
  DOCUMENT_INGESTION_QUEUE,
  getRedisConnectionOptions,
  type AudioTranscriptionJobData,
  type DocumentIngestionJobData,
} from './config/queue.js';
import { processAudioTranscriptionJob } from './workers/audio-transcription.processor.js';
import { processDocumentIngestionJob } from './workers/document-ingestion.processor.js';

export function startDocumentIngestionWorker(): Worker<DocumentIngestionJobData> {
  const worker = new Worker<DocumentIngestionJobData>(
    DOCUMENT_INGESTION_QUEUE,
    processDocumentIngestionJob,
    {
      connection: getRedisConnectionOptions(),
      concurrency: 2,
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

export function startAudioTranscriptionWorker(): Worker<AudioTranscriptionJobData> {
  const worker = new Worker<AudioTranscriptionJobData>(
    AUDIO_TRANSCRIPTION_QUEUE,
    processAudioTranscriptionJob,
    {
      connection: getRedisConnectionOptions(),
      concurrency: 2,
      drainDelay: 30_000,
      stalledInterval: 60_000,
    },
  );

  worker.on('failed', (job, err) => {
    logger.error(
      { jobId: job?.id, transcriptId: job?.data?.transcriptId, err },
      'Audio transcription job failed',
    );
  });

  return worker;
}

const isDirectExecution =
  process.argv[1]?.endsWith('worker.ts') || process.argv[1]?.endsWith('worker.js');

if (isDirectExecution) {
  prisma
    .$connect()
    .then(() => {
      const docWorker = startDocumentIngestionWorker();
      const audioWorker = startAudioTranscriptionWorker();
      logger.info('COURT AI standalone BullMQ workers started (documents + audio)');
      const shutdown = async () => {
        await Promise.all([docWorker.close(), audioWorker.close()]);
        await prisma.$disconnect();
        process.exit(0);
      };
      process.on('SIGINT', shutdown);
      process.on('SIGTERM', shutdown);
    })
    .catch((err) => {
      logger.error({ err }, 'Failed to start BullMQ workers');
      process.exit(1);
    });
}
