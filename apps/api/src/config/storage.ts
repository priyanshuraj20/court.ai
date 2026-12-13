import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import type { Readable } from 'node:stream';
import { NotFoundError, ServiceUnavailableError } from '../utils/errors.js';
import { getEnv, type AppEnv } from './env.js';
import { logger } from './logger.js';

export type StorageProviderName = 'aws_s3' | 'minio';

export interface StorageProvider {
  readonly name: StorageProviderName;
  putObject(params: { key: string; body: Buffer; contentType: string }): Promise<void>;
  headObject(key: string): Promise<{ contentLength?: number }>;
  getObjectStream(key: string): Promise<Readable>;
  deleteObject(key: string): Promise<void>;
  checkHealth(): Promise<void>;
}

class S3StorageAdapter implements StorageProvider {
  public readonly name: StorageProviderName;
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly autoCreateBucket: boolean;
  private bucketEnsured = false;

  constructor(params: {
    name: StorageProviderName;
    region: string;
    bucket: string;
    accessKeyId: string;
    secretAccessKey: string;
    endpoint?: string;
    forcePathStyle?: boolean;
    autoCreateBucket?: boolean;
  }) {
    this.name = params.name;
    this.bucket = params.bucket;
    this.autoCreateBucket = Boolean(params.autoCreateBucket);
    this.client = new S3Client({
      region: params.region,
      ...(params.endpoint ? { endpoint: params.endpoint } : {}),
      ...(params.forcePathStyle ? { forcePathStyle: true } : {}),
      credentials: {
        accessKeyId: params.accessKeyId,
        secretAccessKey: params.secretAccessKey,
      },
    });
  }

  private async ensureBucket(): Promise<void> {
    if (!this.autoCreateBucket || this.bucketEnsured) return;
    try {
      await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }));
      this.bucketEnsured = true;
    } catch {
      try {
        await this.client.send(new CreateBucketCommand({ Bucket: this.bucket }));
        this.bucketEnsured = true;
      } catch {
        await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }));
        this.bucketEnsured = true;
      }
    }
  }

  async putObject(params: { key: string; body: Buffer; contentType: string }): Promise<void> {
    await this.ensureBucket();
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: params.key,
        Body: params.body,
        ContentType: params.contentType,
      }),
    );
  }

  async headObject(key: string): Promise<{ contentLength?: number }> {
    const res = await this.client.send(
      new HeadObjectCommand({
        Bucket: this.bucket,
        Key: key,
      }),
    );
    return { contentLength: res.ContentLength };
  }

  async checkHealth(): Promise<void> {
    await this.ensureBucket();
    await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }));
  }

  async getObjectStream(key: string): Promise<Readable> {
    try {
      const res = await this.client.send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: key,
        }),
      );
      if (!res.Body) {
        throw new NotFoundError('Stored document object was not found.');
      }
      return res.Body as Readable;
    } catch (err) {
      if (err instanceof NotFoundError) throw err;
      const e = err as { name?: string; $metadata?: { httpStatusCode?: number } };
      if (e?.name === 'NoSuchKey' || e?.$metadata?.httpStatusCode === 404) {
        throw new NotFoundError('Stored document object was not found.');
      }
      throw new ServiceUnavailableError('Document storage is currently unavailable.');
    }
  }

  async deleteObject(key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: key,
      }),
    );
  }
}

export function buildStorageAdapters(env: AppEnv): Partial<Record<StorageProviderName, StorageProvider>> {
  const adapters: Partial<Record<StorageProviderName, StorageProvider>> = {};

  if (env.AWS_REGION && env.AWS_S3_BUCKET && env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY) {
    adapters.aws_s3 = new S3StorageAdapter({
      name: 'aws_s3',
      region: env.AWS_REGION,
      bucket: env.AWS_S3_BUCKET,
      accessKeyId: env.AWS_ACCESS_KEY_ID,
      secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
      forcePathStyle: false,
      autoCreateBucket: false,
    });
  }

  if (env.S3_ENDPOINT && env.S3_BUCKET && env.S3_ACCESS_KEY && env.S3_SECRET_KEY) {
    adapters.minio = new S3StorageAdapter({
      name: 'minio',
      region: env.S3_REGION,
      bucket: env.S3_BUCKET,
      accessKeyId: env.S3_ACCESS_KEY,
      secretAccessKey: env.S3_SECRET_KEY,
      endpoint: env.S3_ENDPOINT,
      forcePathStyle: env.S3_FORCE_PATH_STYLE,
      autoCreateBucket: true,
    });
  }

  return adapters;
}

export async function putDocumentWithFallback(params: {
  key: string;
  body: Buffer;
  contentType: string;
  primaryProvider: StorageProviderName;
  adapters: Partial<Record<StorageProviderName, StorageProvider>>;
  correlationId?: string;
}): Promise<{ storageProvider: StorageProviderName }> {
  const fallbackName: StorageProviderName = params.primaryProvider === 'aws_s3' ? 'minio' : 'aws_s3';
  const order: StorageProviderName[] = [params.primaryProvider, fallbackName];

  let lastErr: unknown = null;
  for (const providerName of order) {
    const adapter = params.adapters[providerName];
    if (!adapter) continue;
    try {
      await adapter.putObject({
        key: params.key,
        body: params.body,
        contentType: params.contentType,
      });
      return { storageProvider: providerName };
    } catch (err) {
      lastErr = err;
      logger.warn(
        { err, provider: providerName, key: params.key, correlationId: params.correlationId },
        'Storage provider upload failed',
      );
    }
  }

  logger.error(
    { err: lastErr, key: params.key, correlationId: params.correlationId },
    'All configured storage providers failed',
  );
  throw new ServiceUnavailableError('Document storage is currently unavailable. Please retry.');
}

let cachedAdapters: Partial<Record<StorageProviderName, StorageProvider>> | null = null;

function getAdapters(): Partial<Record<StorageProviderName, StorageProvider>> {
  if (!cachedAdapters) {
    cachedAdapters = buildStorageAdapters(getEnv());
  }
  return cachedAdapters;
}

export function resetStorageAdapters(): void {
  cachedAdapters = null;
}

export async function putPrivateDocument(params: {
  key: string;
  body: Buffer;
  contentType: string;
  correlationId?: string;
}): Promise<{ storageProvider: StorageProviderName }> {
  const env = getEnv();
  return putDocumentWithFallback({
    ...params,
    primaryProvider: env.STORAGE_PRIMARY_PROVIDER,
    adapters: getAdapters(),
  });
}

export async function headPrivateDocument(
  storageProvider: string,
  key: string,
): Promise<{ contentLength?: number }> {
  const adapter = getAdapters()[storageProvider as StorageProviderName];
  if (!adapter) {
    throw new ServiceUnavailableError(`Storage provider "${storageProvider}" is not configured`);
  }
  return adapter.headObject(key);
}

export async function getPrivateDocumentStream(
  storageProvider: string,
  key: string,
): Promise<Readable> {
  const adapter = getAdapters()[storageProvider as StorageProviderName];
  if (!adapter) {
    throw new ServiceUnavailableError(`Storage provider "${storageProvider}" is not configured`);
  }
  return adapter.getObjectStream(key);
}

export async function deletePrivateDocument(storageProvider: string, key: string): Promise<void> {
  const adapter = getAdapters()[storageProvider as StorageProviderName];
  if (!adapter) return;
  await adapter.deleteObject(key);
}

export async function checkStorageHealth(): Promise<{
  provider: StorageProviderName;
  status: 'ok' | 'unavailable';
}> {
  const env = getEnv();
  const adapter = getAdapters()[env.STORAGE_PRIMARY_PROVIDER];
  if (!adapter) {
    return { provider: env.STORAGE_PRIMARY_PROVIDER, status: 'unavailable' };
  }
  try {
    await adapter.checkHealth();
    return { provider: env.STORAGE_PRIMARY_PROVIDER, status: 'ok' };
  } catch {
    return { provider: env.STORAGE_PRIMARY_PROVIDER, status: 'unavailable' };
  }
}
