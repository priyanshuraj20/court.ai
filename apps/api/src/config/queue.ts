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

export function parseRedisConnectionOptions(redisUrl: string): ConnectionOptions {
  const url = new URL(redisUrl);
  const useTls = url.protocol === 'rediss:';
  return {
    host: url.hostname,
    port: Number(url.port || (useTls ? '6380' : '6379')),
    username: url.username ? decodeURIComponent(url.username) : undefined,
    password: url.password ? decodeURIComponent(url.password) : undefined,
    ...(useTls ? { tls: {} } : {}),
    maxRetriesPerRequest: null,
  };
}

export function getRedisConnectionOptions(): ConnectionOptions {
  return parseRedisConnectionOptions(getEnv().REDIS_URL);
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

export async function closeDocumentIngestionQueue(): Promise<void> {
  if (!cachedQueue) return;
  await cachedQueue.close();
  cachedQueue = null;
}
