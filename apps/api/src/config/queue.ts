import { Queue } from 'bullmq';
import type { ConnectionOptions } from 'bullmq';
import { getEnv } from './env.js';

export interface DocumentIngestionJobData {
  documentId: string;
  courtId: string;
  caseId: string;
  correlationId?: string;
}

export const DOCUMENT_INGESTION_QUEUE = 'document-ingestion';

let cachedQueue: Queue<DocumentIngestionJobData> | null = null;

export function getRedisConnectionOptions(): ConnectionOptions {
  const env = getEnv();
  const url = new URL(env.REDIS_URL);
  return {
    host: url.hostname,
    port: Number(url.port || '6379'),
    password: url.password || undefined,
    maxRetriesPerRequest: null,
  };
}

export function getDocumentIngestionQueue(): Queue<DocumentIngestionJobData> {
  if (cachedQueue) return cachedQueue;
  cachedQueue = new Queue<DocumentIngestionJobData>(DOCUMENT_INGESTION_QUEUE, {
    connection: getRedisConnectionOptions(),
    defaultJobOptions: {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 1000,
      },
      removeOnComplete: 100,
      removeOnFail: 200,
    },
  });
  return cachedQueue;
}

export async function enqueueDocumentIngestion(data: DocumentIngestionJobData): Promise<void> {
  const queue = getDocumentIngestionQueue();
  await queue.add('ingest-document', data, {
    jobId: `${data.documentId}-${Date.now()}`,
  });
}
