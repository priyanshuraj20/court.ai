import {
  CreateBucketCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import type { Readable } from 'node:stream';
import { getEnv } from './env.js';

let cachedClient: S3Client | null = null;
let bucketEnsured = false;

export function getS3Client(): S3Client {
  if (cachedClient) return cachedClient;
  const env = getEnv();
  cachedClient = new S3Client({
    region: env.S3_REGION,
    endpoint: env.S3_ENDPOINT,
    forcePathStyle: env.S3_FORCE_PATH_STYLE,
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY,
      secretAccessKey: env.S3_SECRET_KEY,
    },
  });
  return cachedClient;
}

export async function ensureBucketExists(): Promise<void> {
  if (bucketEnsured) return;
  const env = getEnv();
  const client = getS3Client();
  try {
    await client.send(new HeadBucketCommand({ Bucket: env.S3_BUCKET }));
    bucketEnsured = true;
  } catch {
    try {
      await client.send(new CreateBucketCommand({ Bucket: env.S3_BUCKET }));
      bucketEnsured = true;
    } catch {
      // Bucket may have been created concurrently
      await client.send(new HeadBucketCommand({ Bucket: env.S3_BUCKET }));
      bucketEnsured = true;
    }
  }
}

export async function putPrivateObject(params: {
  key: string;
  body: Buffer;
  contentType: string;
}): Promise<void> {
  const env = getEnv();
  await ensureBucketExists();
  const client = getS3Client();
  await client.send(
    new PutObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: params.key,
      Body: params.body,
      ContentType: params.contentType,
    }),
  );
}

export async function headPrivateObject(key: string): Promise<{ contentLength?: number }> {
  const env = getEnv();
  const client = getS3Client();
  const res = await client.send(
    new HeadObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: key,
    }),
  );
  return { contentLength: res.ContentLength };
}

export async function getPrivateObjectStream(key: string): Promise<Readable> {
  const env = getEnv();
  const client = getS3Client();
  const res = await client.send(
    new GetObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: key,
    }),
  );
  if (!res.Body) {
    throw new Error('Object stream body is empty');
  }
  return res.Body as Readable;
}
