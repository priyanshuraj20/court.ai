import express from 'express';
import { MulterError } from 'multer';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { errorHandler } from '../../src/middleware/error-handler.js';
import {
  BadGatewayError,
  GatewayTimeoutError,
  RateLimitError,
  ServiceUnavailableError,
} from '../../src/utils/errors.js';

describe('Phase 3-4 Reliability, Error Classification & Health RBAC', () => {
  it('returns 413 for Multer LIMIT_FILE_SIZE and preserves 429/502/503/504 error contracts', async () => {
    const app = express();
    app.get('/limit', (_req, _res, next) => next(new MulterError('LIMIT_FILE_SIZE', 'file')));
    app.get('/quota', (_req, _res, next) => next(new RateLimitError('Provider quota exceeded')));
    app.get('/badgw', (_req, _res, next) => next(new BadGatewayError('Bad upstream')));
    app.get('/unavail', (_req, _res, next) => next(new ServiceUnavailableError('Redis down')));
    app.get('/timeout', (_req, _res, next) => next(new GatewayTimeoutError('AI timeout')));
    app.use(errorHandler);

    const r413 = await request(app).get('/limit');
    expect(r413.status).toBe(413);
    expect(r413.body.error.code).toBe('PAYLOAD_TOO_LARGE');

    const r429 = await request(app).get('/quota');
    expect(r429.status).toBe(429);
    expect(r429.body.error.code).toBe('RATE_LIMITED');

    const r502 = await request(app).get('/badgw');
    expect(r502.status).toBe(502);
    expect(r502.body.error.code).toBe('BAD_GATEWAY');

    const r503 = await request(app).get('/unavail');
    expect(r503.status).toBe(503);
    expect(r503.body.error.code).toBe('SERVICE_UNAVAILABLE');

    const r504 = await request(app).get('/timeout');
    expect(r504.status).toBe(504);
    expect(r504.body.error.code).toBe('GATEWAY_TIMEOUT');
  });

  it('serves /api/v1/health liveness and requires auth on /api/v1/admin/diagnostics', async () => {
    const app = createApp();

    const health = await request(app).get('/api/v1/health');
    expect(health.status).toBe(200);
    expect(health.body.data.status).toBe('ok');

    const diagUnauth = await request(app).get('/api/v1/admin/diagnostics');
    expect(diagUnauth.status).toBe(401);
  });
});
