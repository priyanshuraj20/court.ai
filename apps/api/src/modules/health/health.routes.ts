import { Router, type NextFunction, type Request, type Response } from 'express';
import { prisma } from '../../config/db.js';
import { getEnv } from '../../config/env.js';
import {
  getAudioTranscriptionQueue,
  getDocumentIngestionQueue,
  getEmailDeliveryQueue,
} from '../../config/queue.js';
import { checkStorageHealth } from '../../config/storage.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';

export const healthRouter = Router();
export const diagnosticsRouter = Router();

async function checkPostgres(): Promise<{ status: 'ok' | 'unavailable'; latencyMs: number | null }> {
  const t0 = performance.now();
  try {
    await prisma.$queryRawUnsafe('SELECT 1');
    return { status: 'ok', latencyMs: Math.round(performance.now() - t0) };
  } catch {
    return { status: 'unavailable', latencyMs: null };
  }
}

async function checkRedisAndQueues(): Promise<{
  status: 'ok' | 'unavailable';
  queues: Record<string, { waiting: number; active: number; failed: number }> | null;
}> {
  try {
    const docQ = getDocumentIngestionQueue();
    const audioQ = getAudioTranscriptionQueue();
    const emailQ = getEmailDeliveryQueue();

    const timeout = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Redis check timeout')), 2500),
    );

    const [docCounts, audioCounts, emailCounts] = await Promise.race([
      Promise.all([
        docQ.getJobCounts('waiting', 'active', 'failed'),
        audioQ.getJobCounts('waiting', 'active', 'failed'),
        emailQ.getJobCounts('waiting', 'active', 'failed'),
      ]),
      timeout,
    ]);

    return {
      status: 'ok',
      queues: {
        documentIngestion: {
          waiting: docCounts.waiting ?? 0,
          active: docCounts.active ?? 0,
          failed: docCounts.failed ?? 0,
        },
        audioTranscription: {
          waiting: audioCounts.waiting ?? 0,
          active: audioCounts.active ?? 0,
          failed: audioCounts.failed ?? 0,
        },
        emailDelivery: {
          waiting: emailCounts.waiting ?? 0,
          active: emailCounts.active ?? 0,
          failed: emailCounts.failed ?? 0,
        },
      },
    };
  } catch {
    return { status: 'unavailable', queues: null };
  }
}

async function checkAiService(): Promise<{ status: 'ok' | 'unavailable'; latencyMs: number | null }> {
  const env = getEnv();
  const t0 = performance.now();
  try {
    const res = await fetch(`${env.AI_SERVICE_URL}/health`, {
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) {
      return { status: 'unavailable', latencyMs: null };
    }
    return { status: 'ok', latencyMs: Math.round(performance.now() - t0) };
  } catch {
    return { status: 'unavailable', latencyMs: null };
  }
}

// Liveness probe (fast, no external calls)
healthRouter.get('/', (_req: Request, res: Response) => {
  res.json({ data: { status: 'ok', service: 'court-ai-api' } });
});

// Readiness probe (PostgreSQL + Redis)
healthRouter.get('/ready', async (_req: Request, res: Response) => {
  const [db, redis] = await Promise.all([checkPostgres(), checkRedisAndQueues()]);
  const ready = db.status === 'ok' && redis.status === 'ok';
  res.status(ready ? 200 : 503).json({
    data: {
      status: ready ? 'ready' : 'degraded',
      dependencies: {
        postgres: db.status,
        redis: redis.status,
      },
    },
  });
});

// Restricted Super Admin Diagnostics (no secrets exposed)
diagnosticsRouter.get(
  '/',
  requireAuth,
  requireRole('SUPER_ADMIN'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const env = getEnv();
      const [db, redis, storage, aiService] = await Promise.all([
        checkPostgres(),
        checkRedisAndQueues(),
        checkStorageHealth(),
        checkAiService(),
      ]);

      res.json({
        data: {
          checkedAt: new Date().toISOString(),
          postgres: db,
          redis: { status: redis.status },
          queues: redis.queues,
          storage,
          aiService,
          email: {
            enabled: env.EMAIL_ENABLED,
            provider: env.EMAIL_ENABLED ? env.EMAIL_PROVIDER : 'disabled',
          },
        },
      });
    } catch (err) {
      next(err);
    }
  },
);
