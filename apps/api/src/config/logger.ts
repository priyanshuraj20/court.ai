import pino from 'pino';

export const logger = pino({
  level: process.env.NODE_ENV === 'test' ? 'silent' : 'info',
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'req.headers["x-internal-service-token"]',
      'res.headers["set-cookie"]',
      '*.password',
      '*.passwordHash',
      '*.token',
      '*.oneTimeToken',
      '*.tokenHash',
      '*.licenseKey',
      '*.keyHash',
      '*.accessToken',
      '*.refreshToken',
      '*.accessKeyId',
      '*.secretAccessKey',
      '*.apiKey',
      '*.credentials',
      '*.S3_SECRET_KEY',
      '*.AWS_SECRET_ACCESS_KEY',
      '*.GEMINI_API_KEY',
      '*.QDRANT_API_KEY',
      '*.UPSTASH_REDIS_REST_TOKEN',
      '*.RESEND_API_KEY',
    ],
    censor: '[REDACTED]',
  },
});
