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
import { isValidCaseTransition } from '../../src/modules/cases/cases.state-machine.js';
import { validatePdfUpload } from '../../src/modules/documents/documents.validation.js';
import { signAccessToken } from '../../src/utils/crypto.js';

describe('Court Staff Unit Tests (State Machine, PDF Validation & RBAC)', () => {
  const app = createApp();

  beforeEach(() => {
    mockFindUniqueUser.mockReset();
  });

  it('enforces allowed case status transitions and blocks terminal disposed transitions', () => {
    expect(isValidCaseTransition('filed', 'scrutiny')).toBe(true);
    expect(isValidCaseTransition('scrutiny', 'listed')).toBe(true);
    expect(isValidCaseTransition('listed', 'heard')).toBe(true);
    expect(isValidCaseTransition('heard', 'order_reserved')).toBe(true);
    expect(isValidCaseTransition('order_reserved', 'disposed')).toBe(true);

    expect(isValidCaseTransition('filed', 'disposed')).toBe(false);
    expect(isValidCaseTransition('filed', 'filed')).toBe(false);
    expect(isValidCaseTransition('disposed', 'listed')).toBe(false);
  });

  it('validates PDF MIME, extension, size, and magic bytes', () => {
    const validBuf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n');
    expect(() =>
      validatePdfUpload({
        originalname: 'plaint.pdf',
        mimetype: 'application/pdf',
        size: validBuf.length,
        buffer: validBuf,
        maxBytes: 1024 * 1024,
      }),
    ).not.toThrow();

    expect(() =>
      validatePdfUpload({
        originalname: 'spoof.pdf',
        mimetype: 'application/pdf',
        size: 16,
        buffer: Buffer.from('NOT-A-PDF-HEADER'),
        maxBytes: 1024 * 1024,
      }),
    ).toThrow(/Invalid PDF file signature/);

    expect(() =>
      validatePdfUpload({
        originalname: 'script.exe',
        mimetype: 'application/octet-stream',
        size: validBuf.length,
        buffer: validBuf,
        maxBytes: 1024 * 1024,
      }),
    ).toThrow(/application\/pdf/);

    expect(() =>
      validatePdfUpload({
        originalname: 'huge.pdf',
        mimetype: 'application/pdf',
        size: 5 * 1024 * 1024,
        buffer: validBuf,
        maxBytes: 1024 * 1024,
      }),
    ).toThrow(/exceeds maximum limit/);
  });

  it('rejects unauthenticated requests and non-COURT_STAFF roles', async () => {
    const unauth = await request(app).get('/api/v1/staff/dashboard');
    expect(unauth.status).toBe(401);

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
          court: { name: 'Alpha Court', status: 'active' },
        },
      ],
    });
    const judgeToken = signAccessToken({ sub: 'user-judge', role: 'JUDGE', courtId: 'court-1' });
    const forbidden = await request(app)
      .get('/api/v1/cases')
      .set('Authorization', `Bearer ${judgeToken}`);
    expect(forbidden.status).toBe(403);
  });

  it('rejects client-supplied courtId on Court Staff routes with 403', async () => {
    mockFindUniqueUser.mockResolvedValue({
      id: 'user-staff',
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
          court: { name: 'Alpha Court', status: 'active' },
        },
      ],
    });
    const staffToken = signAccessToken({
      sub: 'user-staff',
      role: 'COURT_STAFF',
      courtId: 'court-1',
    });

    const queryAttempt = await request(app)
      .get('/api/v1/cases?courtId=court-2')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(queryAttempt.status).toBe(403);

    const bodyAttempt = await request(app)
      .post('/api/v1/hearings')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ courtId: 'court-2' });
    expect(bodyAttempt.status).toBe(403);
  });

  it('returns 422 VALIDATION_ERROR (not 500) on invalid multipart document metadata', async () => {
    mockFindUniqueUser.mockResolvedValue({
      id: 'user-staff',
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
          court: { name: 'Alpha Court', status: 'active' },
        },
      ],
    });
    const staffToken = signAccessToken({
      sub: 'user-staff',
      role: 'COURT_STAFF',
      courtId: 'court-1',
    });

    const res = await request(app)
      .post('/api/v1/cases/11111111-1111-4111-8111-111111111111/documents')
      .set('Authorization', `Bearer ${staffToken}`)
      .field('title', 'X')
      .field('documentType', 'invalid_type')
      .attach('file', Buffer.from('%PDF-1.4\n'), {
        filename: 'doc.pdf',
        contentType: 'application/pdf',
      });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});
