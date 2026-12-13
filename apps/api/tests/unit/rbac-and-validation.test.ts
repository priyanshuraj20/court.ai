import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://courtai:test@localhost:5432/courtai';
process.env.ACCESS_TOKEN_SECRET = 'test-access-secret-must-be-at-least-32-chars';
process.env.REFRESH_TOKEN_SECRET = 'test-refresh-secret-must-be-at-least-32-chars';

const mockFindUniqueUser = vi.fn();

vi.mock('../../src/config/db.js', () => ({
  prisma: {
    user: {
      findUnique: (...args: unknown[]) => mockFindUniqueUser(...args),
    },
  },
}));

import { createApp } from '../../src/app.js';
import { signAccessToken } from '../../src/utils/crypto.js';

describe('API RBAC, Validation & Error Contract', () => {
  const app = createApp();

  beforeEach(() => {
    mockFindUniqueUser.mockReset();
  });

  it('returns health check with correlationId header', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.headers['x-correlation-id']).toBeTruthy();
    expect(res.body.data).toEqual({ status: 'ok', service: 'court-ai-api' });
  });

  it('rejects unauthenticated requests to Super Admin routes with 401', async () => {
    const res = await request(app).get('/api/v1/admin/dashboard');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
    expect(res.body.error.correlationId).toBeTruthy();
  });

  it('denies COURT_ADMIN access to Super Admin endpoints with 403', async () => {
    mockFindUniqueUser.mockResolvedValue({
      id: 'user-ca',
      name: 'Court Admin',
      email: 'ca@court.local',
      globalRole: 'NONE',
      status: 'active',
      preferredLanguage: 'en',
      userCourtRoles: [
        {
          role: 'COURT_ADMIN',
          courtId: 'court-1',
          status: 'active',
          court: { name: 'District Court', status: 'active' },
        },
      ],
    });

    const token = signAccessToken({ sub: 'user-ca', role: 'COURT_ADMIN', courtId: 'court-1' });
    const res = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('denies SUPER_ADMIN when user resolves inactive (401)', async () => {
    mockFindUniqueUser.mockResolvedValue({
      id: 'user-inactive',
      name: 'Inactive SA',
      email: 'sa@courtai.local',
      globalRole: 'SUPER_ADMIN',
      status: 'inactive',
      preferredLanguage: 'en',
      userCourtRoles: [],
    });

    const token = signAccessToken({ sub: 'user-inactive', role: 'SUPER_ADMIN', courtId: null });
    const res = await request(app)
      .get('/api/v1/admin/courts')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(401);
  });

  it('denies COURT_ADMIN immediately when their court is inactive (401)', async () => {
    mockFindUniqueUser.mockResolvedValue({
      id: 'user-ca-inactive-court',
      name: 'Court Admin',
      email: 'ca@court.local',
      globalRole: 'NONE',
      status: 'active',
      preferredLanguage: 'en',
      userCourtRoles: [
        {
          role: 'COURT_ADMIN',
          courtId: 'court-inactive',
          status: 'active',
          court: { name: 'Inactive Court', status: 'inactive' },
        },
      ],
    });

    const token = signAccessToken({
      sub: 'user-ca-inactive-court',
      role: 'COURT_ADMIN',
      courtId: 'court-inactive',
    });
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(401);
  });

  it('returns field-level 422 validation errors on invalid create-court payload', async () => {
    mockFindUniqueUser.mockResolvedValue({
      id: 'user-sa',
      name: 'Super Admin',
      email: 'sa@courtai.local',
      globalRole: 'SUPER_ADMIN',
      status: 'active',
      preferredLanguage: 'en',
      userCourtRoles: [],
    });

    const token = signAccessToken({ sub: 'user-sa', role: 'SUPER_ADMIN', courtId: null });
    const res = await request(app)
      .post('/api/v1/admin/courts')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'A', code: 'bad code!', location: '' });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(res.body.error.details)).toBe(true);
    expect(res.body.error.details.length).toBeGreaterThanOrEqual(2);
  });

  it('returns 422 on invalid invitation acceptance payload', async () => {
    const res = await request(app).post('/api/v1/auth/invitations/accept').send({
      token: 'short',
      name: 'A',
      email: 'not-an-email',
      password: '123',
    });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 400 BAD_REQUEST on malformed JSON payload', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": "bad-json"');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BAD_REQUEST');
    expect(res.body.error.correlationId).toBeTruthy();
  });
});
