import { describe, expect, it, vi } from 'vitest';
import { Readable } from 'node:stream';
import { parseRedisConnectionOptions } from '../../src/config/queue.js';
import {
  putDocumentWithFallback,
  type StorageProvider,
} from '../../src/config/storage.js';
import { ServiceUnavailableError } from '../../src/utils/errors.js';

describe('Cloud Storage Abstraction & Upstash Redis Parsing', () => {
  it('uploads to primary aws_s3 provider when healthy', async () => {
    const awsPut = vi.fn().mockResolvedValue(undefined);
    const minioPut = vi.fn().mockResolvedValue(undefined);

    const adapters: Record<'aws_s3' | 'minio', StorageProvider> = {
      aws_s3: {
        name: 'aws_s3',
        putObject: awsPut,
        headObject: vi.fn().mockResolvedValue({ contentLength: 10 }),
        getObjectStream: vi.fn().mockResolvedValue(Readable.from('pdf')),
        deleteObject: vi.fn().mockResolvedValue(undefined),
      },
      minio: {
        name: 'minio',
        putObject: minioPut,
        headObject: vi.fn().mockResolvedValue({ contentLength: 10 }),
        getObjectStream: vi.fn().mockResolvedValue(Readable.from('pdf')),
        deleteObject: vi.fn().mockResolvedValue(undefined),
      },
    };

    const res = await putDocumentWithFallback({
      key: 'courts/1/cases/2/doc.pdf',
      body: Buffer.from('%PDF-1.4'),
      contentType: 'application/pdf',
      primaryProvider: 'aws_s3',
      adapters,
    });

    expect(res.storageProvider).toBe('aws_s3');
    expect(awsPut).toHaveBeenCalledTimes(1);
    expect(minioPut).not.toHaveBeenCalled();
  });

  it('falls back to minio when aws_s3 fails and records minio as storageProvider', async () => {
    const awsPut = vi.fn().mockRejectedValue(new Error('S3 timeout'));
    const minioPut = vi.fn().mockResolvedValue(undefined);

    const adapters: Record<'aws_s3' | 'minio', StorageProvider> = {
      aws_s3: {
        name: 'aws_s3',
        putObject: awsPut,
        headObject: vi.fn(),
        getObjectStream: vi.fn(),
        deleteObject: vi.fn(),
      },
      minio: {
        name: 'minio',
        putObject: minioPut,
        headObject: vi.fn(),
        getObjectStream: vi.fn(),
        deleteObject: vi.fn(),
      },
    };

    const res = await putDocumentWithFallback({
      key: 'courts/1/cases/2/doc.pdf',
      body: Buffer.from('%PDF-1.4'),
      contentType: 'application/pdf',
      primaryProvider: 'aws_s3',
      adapters,
    });

    expect(res.storageProvider).toBe('minio');
    expect(awsPut).toHaveBeenCalledTimes(1);
    expect(minioPut).toHaveBeenCalledTimes(1);
  });

  it('throws ServiceUnavailableError when all configured providers fail', async () => {
    const adapters: Partial<Record<'aws_s3' | 'minio', StorageProvider>> = {
      aws_s3: {
        name: 'aws_s3',
        putObject: vi.fn().mockRejectedValue(new Error('S3 down')),
        headObject: vi.fn(),
        getObjectStream: vi.fn(),
        deleteObject: vi.fn(),
      },
    };

    await expect(
      putDocumentWithFallback({
        key: 'courts/1/cases/2/doc.pdf',
        body: Buffer.from('%PDF-1.4'),
        contentType: 'application/pdf',
        primaryProvider: 'aws_s3',
        adapters,
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableError);
  });

  it('parses Upstash rediss:// URLs with TLS and local redis:// without TLS', () => {
    const upstash = parseRedisConnectionOptions('rediss://default:secret123@example.upstash.io:6379');
    expect(upstash).toMatchObject({
      host: 'example.upstash.io',
      port: 6379,
      username: 'default',
      password: 'secret123',
      tls: {},
      maxRetriesPerRequest: null,
    });

    const local = parseRedisConnectionOptions('redis://localhost:6379');
    expect(local).toMatchObject({
      host: 'localhost',
      port: 6379,
      maxRetriesPerRequest: null,
    });
    expect('tls' in local).toBe(false);
  });
});
