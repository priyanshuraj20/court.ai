import { Queue } from 'bullmq';
import type { ConnectionOptions } from 'bullmq';
import { ServiceUnavailableError } from '../utils/errors.js';
import { getEnv } from './env.js';
import { logger } from './logger.js';

export interface DocumentIngestionJobData {
  documentId: string;
  courtId: string;
  caseId: string;
  correlationId?: string;
}

export interface AudioTranscriptionJobData {
  transcriptId: string;
  hearingId: string;
  courtId: string;
  caseId: string;
  language?: string;
  correlationId?: string;
}

export interface EmailDeliveryJobData {
  to: string;
  recipientRole: 'COURT_ADMIN' | 'JUDGE' | 'COURT_STAFF';
  courtName: string;
  actionUrl: string;
  oneTimeSecret: string;
  expiresAtIso: string;
  idempotencyKey?: string;
  correlationId?: string;
}

export const DOCUMENT_INGESTION_QUEUE = 'document-ingestion';
export const AUDIO_TRANSCRIPTION_QUEUE = 'audio-transcription';
export const EMAIL_DELIVERY_QUEUE = 'email-delivery';

let cachedQueue: Queue<DocumentIngestionJobData> | null = null;
let cachedAudioQueue: Queue<AudioTranscriptionJobData> | null = null;
let cachedEmailQueue: Queue<EmailDeliveryJobData> | null = null;

export function parseRedisConnectionOptions(redisUrl: string): ConnectionOptions {
  const url = new URL(redisUrl);
  const useTls = url.protocol === 'rediss:';
  return {
    host: url.hostname,
    port: Number(url.port || (useTls ? '6380' : '6379')),
    username: url.username ? decodeURIComponent(url.username) : undefined,
    password: url.password ? decodeURIComponent(url.password) : undefined,
    ...(useTls ? { tls: { servername: url.hostname } } : {}),
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    retryStrategy: (times: number) => Math.min(times * 500, 15_000),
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
  cachedQueue.on('error', (err) => {
    logger.error({ err, queue: DOCUMENT_INGESTION_QUEUE }, 'BullMQ queue error');
  });
  return cachedQueue;
}

export async function enqueueDocumentIngestion(data: DocumentIngestionJobData): Promise<void> {
  try {
    const queue = getDocumentIngestionQueue();
    await queue.add('ingest-document', data, {
      jobId: `${data.documentId}-${Date.now()}`,
    });
  } catch (err) {
    logger.error({ err, documentId: data.documentId }, 'Failed to enqueue document ingestion job');
    throw new ServiceUnavailableError('Document processing queue is temporarily unavailable.');
  }
}

export async function closeDocumentIngestionQueue(): Promise<void> {
  if (cachedQueue) {
    await cachedQueue.close();
    cachedQueue = null;
  }
  if (cachedAudioQueue) {
    await cachedAudioQueue.close();
    cachedAudioQueue = null;
  }
  if (cachedEmailQueue) {
    await cachedEmailQueue.close();
    cachedEmailQueue = null;
  }
}

export function getAudioTranscriptionQueue(): Queue<AudioTranscriptionJobData> {
  if (cachedAudioQueue) return cachedAudioQueue;
  cachedAudioQueue = new Queue<AudioTranscriptionJobData>(AUDIO_TRANSCRIPTION_QUEUE, {
    connection: getRedisConnectionOptions(),
    defaultJobOptions: {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 1500,
      },
      removeOnComplete: 100,
      removeOnFail: 200,
    },
  });
  cachedAudioQueue.on('error', (err) => {
    logger.error({ err, queue: AUDIO_TRANSCRIPTION_QUEUE }, 'BullMQ queue error');
  });
  return cachedAudioQueue;
}

export async function enqueueAudioTranscription(data: AudioTranscriptionJobData): Promise<string> {
  try {
    const queue = getAudioTranscriptionQueue();
    const job = await queue.add('transcribe-audio', data, {
      jobId: `${data.transcriptId}-${Date.now()}`,
    });
    return String(job.id ?? '');
  } catch (err) {
    logger.error({ err, transcriptId: data.transcriptId }, 'Failed to enqueue audio transcription job');
    throw new ServiceUnavailableError('Audio transcription queue is temporarily unavailable.');
  }
}

export function getEmailDeliveryQueue(): Queue<EmailDeliveryJobData> {
  if (cachedEmailQueue) return cachedEmailQueue;
  cachedEmailQueue = new Queue<EmailDeliveryJobData>(EMAIL_DELIVERY_QUEUE, {
    connection: getRedisConnectionOptions(),
    defaultJobOptions: {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 2000,
      },
      removeOnComplete: 100,
      removeOnFail: 200,
    },
  });
  cachedEmailQueue.on('error', (err) => {
    logger.error({ err, queue: EMAIL_DELIVERY_QUEUE }, 'BullMQ queue error');
  });
  return cachedEmailQueue;
}

export async function enqueueEmailDelivery(data: EmailDeliveryJobData): Promise<string> {
  const queue = getEmailDeliveryQueue();
  const job = await queue.add('send-onboarding-email', data, {
    ...(data.idempotencyKey ? { jobId: data.idempotencyKey } : {}),
  });
  return String(job.id ?? '');
}
