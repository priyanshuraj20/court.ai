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

function mockCourtAdminUser() {
  mockFindUniqueUser.mockResolvedValue({
    id: 'user-ca-1',
    name: 'Court Admin',
    email: 'ca1@court.local',
    globalRole: 'NONE',
    status: 'active',
    preferredLanguage: 'en',
    userCourtRoles: [
      {
        role: 'COURT_ADMIN',
        courtId: 'court-1',
        status: 'active',
        court: { name: 'District Court 1', status: 'active' },
      },
    ],
  });
}

describe('Court Admin RBAC, Tenant Guard & Validation', () => {
  const app = createApp();

  beforeEach(() => {
    mockFindUniqueUser.mockReset();
  });

  it('rejects unauthenticated access to Court Admin endpoints with 401', async () => {
    const res = await request(app).get('/api/v1/court-admin/dashboard');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects SUPER_ADMIN calling Court Admin routes with 403', async () => {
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
      .get('/api/v1/court-admin/dashboard')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('rejects JUDGE calling Court Admin routes with 403', async () => {
    mockFindUniqueUser.mockResolvedValue({
      id: 'user-judge',
      name: 'Judge',
      email: 'judge@court.local',
      globalRole: 'NONE',
      status: 'active',
      preferredLanguage: 'en',
      userCourtRoles: [
        {
          role: 'JUDGE',
          courtId: 'court-1',
          status: 'active',
          court: { name: 'District Court 1', status: 'active' },
        },
      ],
    });

    const token = signAccessToken({ sub: 'user-judge', role: 'JUDGE', courtId: 'court-1' });
    const res = await request(app)
      .get('/api/v1/court-admin/users')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('rejects client-supplied courtId in body or query with 403', async () => {
    mockCourtAdminUser();
    const token = signAccessToken({ sub: 'user-ca-1', role: 'COURT_ADMIN', courtId: 'court-1' });

    const bodyAttempt = await request(app)
      .post('/api/v1/court-admin/licenses')
      .set('Authorization', `Bearer ${token}`)
      .send({
        courtId: 'court-2',
        role: 'JUDGE',
        intendedEmail: 'judge@court.local',
        expiresInHours: 48,
      });

    expect(bodyAttempt.status).toBe(403);
    expect(bodyAttempt.body.error.code).toBe('FORBIDDEN');

    const queryAttempt = await request(app)
      .get('/api/v1/court-admin/users?courtId=court-2')
      .set('Authorization', `Bearer ${token}`);

    expect(queryAttempt.status).toBe(403);
    expect(queryAttempt.body.error.code).toBe('FORBIDDEN');
  });

  it('validates license creation input (rejects COURT_ADMIN role and bad expiry)', async () => {
    mockCourtAdminUser();
    const token = signAccessToken({ sub: 'user-ca-1', role: 'COURT_ADMIN', courtId: 'court-1' });

    const res = await request(app)
      .post('/api/v1/court-admin/licenses')
      .set('Authorization', `Bearer ${token}`)
      .send({
        role: 'COURT_ADMIN',
        intendedEmail: 'not-an-email',
        expiresInHours: 0,
      });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});
