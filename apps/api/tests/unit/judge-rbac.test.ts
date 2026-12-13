import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://courtai:test@localhost:5432/courtai';
process.env.ACCESS_TOKEN_SECRET = 'test-access-secret-must-be-at-least-32-chars';
process.env.REFRESH_TOKEN_SECRET = 'test-refresh-secret-must-be-at-least-32-chars';

const mockFindUniqueUser = vi.fn();
const mockFindFirstCase = vi.fn();

vi.mock('../../src/config/db.js', () => ({
  prisma: {
    user: {
      findUnique: (...args: unknown[]) => mockFindUniqueUser(...args),
    },
    case: {
      findFirst: (...args: unknown[]) => mockFindFirstCase(...args),
    },
  },
}));

import { createApp } from '../../src/app.js';
import { signAccessToken } from '../../src/utils/crypto.js';

function mockJudgeUser(id = 'judge-1', courtId = 'court-1') {
  mockFindUniqueUser.mockResolvedValue({
    id,
    name: 'Hon. Judge',
    email: 'judge1@court.local',
    globalRole: 'NONE',
    status: 'active',
    preferredLanguage: 'en',
    userCourtRoles: [
      {
        role: 'JUDGE',
        courtId,
        status: 'active',
        court: { name: 'District Court 1', status: 'active' },
      },
    ],
  });
}

describe('Judge RBAC, Court Scope & Validation', () => {
  const app = createApp();

  beforeEach(() => {
    mockFindUniqueUser.mockReset();
    mockFindFirstCase.mockReset();
  });

  it('rejects unauthenticated access to Judge endpoints with 401', async () => {
    const res = await request(app).get('/api/v1/judge/dashboard');
    expect(res.status).toBe(401);
  });

  it('rejects non-Judge roles (COURT_STAFF) with 403', async () => {
    mockFindUniqueUser.mockResolvedValue({
      id: 'staff-1',
      name: 'Staff',
      email: 'staff@court.local',
      globalRole: 'NONE',
      status: 'active',
      preferredLanguage: 'en',
      userCourtRoles: [
        {
          role: 'COURT_STAFF',
          courtId: 'court-1',
          status: 'active',
          court: { name: 'District Court 1', status: 'active' },
        },
      ],
    });

    const token = signAccessToken({ sub: 'staff-1', role: 'COURT_STAFF', courtId: 'court-1' });
    const res = await request(app)
      .get('/api/v1/judge/dashboard')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
  });

  it('rejects client-supplied courtId or judgeId overrides with 403', async () => {
    mockJudgeUser();
    const token = signAccessToken({ sub: 'judge-1', role: 'JUDGE', courtId: 'court-1' });

    const resCourt = await request(app)
      .get('/api/v1/judge/cases?courtId=court-2')
      .set('Authorization', `Bearer ${token}`);
    expect(resCourt.status).toBe(403);

    const resJudge = await request(app)
      .get('/api/v1/judge/hearings?judgeId=judge-2')
      .set('Authorization', `Bearer ${token}`);
    expect(resJudge.status).toBe(403);
  });

  it('rejects invalid UUID case ID with 422', async () => {
    mockJudgeUser();
    const token = signAccessToken({ sub: 'judge-1', role: 'JUDGE', courtId: 'court-1' });

    const res = await request(app)
      .get('/api/v1/judge/cases/not-a-uuid')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(422);
  });

  it('denies unassigned Judge in the same court with 403', async () => {
    mockJudgeUser('judge-1', 'court-1');
    mockFindFirstCase.mockResolvedValue({
      id: '11111111-1111-4111-8111-111111111111',
      courtId: 'court-1',
      caseNumber: 'BLR-DC-01/CIVIL/2026/00001',
      title: 'Assigned Elsewhere',
      assignedJudgeId: 'judge-2',
      accessGrants: [],
    });

    const token = signAccessToken({ sub: 'judge-1', role: 'JUDGE', courtId: 'court-1' });
    const res = await request(app)
      .get('/api/v1/judge/cases/11111111-1111-4111-8111-111111111111')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
  });

  it('returns 404 when case belongs to another court', async () => {
    mockJudgeUser('judge-1', 'court-1');
    mockFindFirstCase.mockResolvedValue(null);

    const token = signAccessToken({ sub: 'judge-1', role: 'JUDGE', courtId: 'court-1' });
    const res = await request(app)
      .get('/api/v1/judge/cases/11111111-1111-4111-8111-111111111111')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(404);
  });
});
