import type express from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/db.js';
import { hashPassword } from '../../src/utils/crypto.js';

const hasLiveDb = Boolean(process.env.RUN_DB_INTEGRATION_TESTS === 'true');

describe.skipIf(!hasLiveDb)('Court Admin & License PostgreSQL Integration', () => {
  let app: express.Express;
  let courtAId = '';
  let courtBId = '';
  let caAToken = '';
  let caBToken = '';
  let caAUserId = '';
  let peerCaAUserId = '';
  let judgeLicenseKey = '';
  let judgeLicenseId = '';
  let staffLicenseId = '';
  let courtBLicenseId = '';
  let registeredJudgeId = '';

  beforeAll(async () => {
    app = createApp();
    await prisma.$connect();

    await prisma.auditLog.deleteMany();
    await prisma.document.deleteMany();
    await prisma.caseEvent.deleteMany();
    await prisma.hearing.deleteMany();
    await prisma.caseAccessGrant.deleteMany();
    await prisma.case.deleteMany();
    await prisma.caseSequence.deleteMany();
    await prisma.httpIdempotencyKey.deleteMany();
    await prisma.license.deleteMany();
    await prisma.courtInvitation.deleteMany();
    await prisma.userCourtRole.deleteMany();
    await prisma.refreshToken.deleteMany();
    await prisma.court.deleteMany();
    await prisma.user.deleteMany();

    const pwHash = await hashPassword('CourtAdmin@123');
    const [courtA, courtB] = await Promise.all([
      prisma.court.create({
        data: { name: 'Alpha District Court', code: 'ALP-DC-01', location: 'Bengaluru', status: 'active' },
      }),
      prisma.court.create({
        data: { name: 'Beta District Court', code: 'BET-DC-02', location: 'Pune', status: 'active' },
      }),
    ]);
    courtAId = courtA.id;
    courtBId = courtB.id;

    const [caA, peerCaA, caB] = await Promise.all([
      prisma.user.create({
        data: {
          name: 'Alpha Admin 1',
          email: 'ca-alpha@court.local',
          passwordHash: pwHash,
          globalRole: 'NONE',
          status: 'active',
        },
      }),
      prisma.user.create({
        data: {
          name: 'Alpha Admin 2',
          email: 'ca-alpha-peer@court.local',
          passwordHash: pwHash,
          globalRole: 'NONE',
          status: 'active',
        },
      }),
      prisma.user.create({
        data: {
          name: 'Beta Admin',
          email: 'ca-beta@court.local',
          passwordHash: pwHash,
          globalRole: 'NONE',
          status: 'active',
        },
      }),
    ]);
    caAUserId = caA.id;
    peerCaAUserId = peerCaA.id;

    await prisma.userCourtRole.createMany({
      data: [
        { userId: caA.id, courtId: courtAId, role: 'COURT_ADMIN', status: 'active' },
        { userId: peerCaA.id, courtId: courtAId, role: 'COURT_ADMIN', status: 'active' },
        { userId: caB.id, courtId: courtBId, role: 'COURT_ADMIN', status: 'active' },
      ],
    });

    const loginA = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'ca-alpha@court.local', password: 'CourtAdmin@123' });
    expect(loginA.status).toBe(200);
    caAToken = loginA.body.data.accessToken;

    const loginB = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'ca-beta@court.local', password: 'CourtAdmin@123' });
    expect(loginB.status).toBe(200);
    caBToken = loginB.body.data.accessToken;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('issues 16-char XXXX-XXXX-XXXX-XXXX licenses and rejects duplicates with 409', async () => {
    const res = await request(app)
      .post('/api/v1/court-admin/licenses')
      .set('Authorization', `Bearer ${caAToken}`)
      .send({ role: 'JUDGE', intendedEmail: 'judge1@alpha.court', expiresInHours: 48 });

    expect(res.status).toBe(201);
    expect(res.body.data.oneTimeKey).toMatch(/^[A-HJ-NP-Z2-9]{4}(-[A-HJ-NP-Z2-9]{4}){3}$/);
    judgeLicenseKey = res.body.data.oneTimeKey;
    judgeLicenseId = res.body.data.license.id;

    // Duplicate active license for same court + email + role -> 409
    const dup = await request(app)
      .post('/api/v1/court-admin/licenses')
      .set('Authorization', `Bearer ${caAToken}`)
      .send({ role: 'JUDGE', intendedEmail: 'JUDGE1@alpha.court', expiresInHours: 48 });
    expect(dup.status).toBe(409);

    // Issue a staff license in Court A and a judge license in Court B
    const staffRes = await request(app)
      .post('/api/v1/court-admin/licenses')
      .set('Authorization', `Bearer ${caAToken}`)
      .send({ role: 'COURT_STAFF', intendedEmail: 'staff1@alpha.court', expiresInHours: 48 });
    expect(staffRes.status).toBe(201);
    staffLicenseId = staffRes.body.data.license.id;

    const courtBRes = await request(app)
      .post('/api/v1/court-admin/licenses')
      .set('Authorization', `Bearer ${caBToken}`)
      .send({ role: 'JUDGE', intendedEmail: 'judge1@beta.court', expiresInHours: 48 });
    expect(courtBRes.status).toBe(201);
    courtBLicenseId = courtBRes.body.data.license.id;
  });

  it('rejects wrong email, invalid key, and handles concurrent redemption atomically', async () => {
    const wrongEmail = await request(app)
      .post('/api/v1/auth/register/license')
      .send({
        licenseKey: judgeLicenseKey,
        name: 'Justice One',
        email: 'wrong@alpha.court',
        password: 'JudgePass@123',
      });
    expect(wrongEmail.status).toBe(400);

    const badKey = await request(app)
      .post('/api/v1/auth/register/license')
      .send({
        licenseKey: 'AAAA-BBBB-CCCC-DDDD',
        name: 'Justice One',
        email: 'judge1@alpha.court',
        password: 'JudgePass@123',
      });
    expect(badKey.status).toBe(400);

    // Concurrent redemption with lowercase/no-hyphen normalized input
    const normalizedInput = judgeLicenseKey.replace(/-/g, '').toLowerCase();
    const [r1, r2] = await Promise.all([
      request(app).post('/api/v1/auth/register/license').send({
        licenseKey: normalizedInput,
        name: 'Justice One',
        email: 'judge1@alpha.court',
        password: 'JudgePass@123',
      }),
      request(app).post('/api/v1/auth/register/license').send({
        licenseKey: judgeLicenseKey,
        name: 'Justice One',
        email: 'judge1@alpha.court',
        password: 'JudgePass@123',
      }),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 400]);

    const winner = r1.status === 201 ? r1 : r2;
    expect(winner.body.data.user.role).toBe('JUDGE');
    expect(winner.body.data.user.courtId).toBe(courtAId);
    registeredJudgeId = winner.body.data.user.id;

    // Cannot issue another license for already-registered user email
    const existingEmail = await request(app)
      .post('/api/v1/court-admin/licenses')
      .set('Authorization', `Bearer ${caAToken}`)
      .send({ role: 'COURT_STAFF', intendedEmail: 'judge1@alpha.court', expiresInHours: 48 });
    expect(existingEmail.status).toBe(409);
  });

  it('enforces cross-court isolation on licenses, users, and audit logs', async () => {
    // Court A Admin cannot revoke Court B license
    const crossRevoke = await request(app)
      .post(`/api/v1/court-admin/licenses/${courtBLicenseId}/revoke`)
      .set('Authorization', `Bearer ${caAToken}`);
    expect(crossRevoke.status).toBe(404);

    // Court A Admin cannot revoke already-accepted license
    const usedRevoke = await request(app)
      .post(`/api/v1/court-admin/licenses/${judgeLicenseId}/revoke`)
      .set('Authorization', `Bearer ${caAToken}`);
    expect(usedRevoke.status).toBe(409);

    // Court A Admin can revoke pending staff license
    const okRevoke = await request(app)
      .post(`/api/v1/court-admin/licenses/${staffLicenseId}/revoke`)
      .set('Authorization', `Bearer ${caAToken}`);
    expect(okRevoke.status).toBe(200);
    expect(okRevoke.body.data.status).toBe('revoked');

    // Court B Admin cannot see Alpha Judge or deactivate them
    const crossUserStatus = await request(app)
      .post(`/api/v1/court-admin/users/${registeredJudgeId}/deactivate`)
      .set('Authorization', `Bearer ${caBToken}`);
    expect(crossUserStatus.status).toBe(404);

    // Court B audit logs never include Court A logs
    const auditB = await request(app)
      .get('/api/v1/court-admin/audit-logs')
      .set('Authorization', `Bearer ${caBToken}`);
    expect(auditB.status).toBe(200);
    for (const entry of auditB.body.data) {
      expect(entry.courtId).toBe(courtBId);
    }
  });

  it('forbids self/peer Court Admin modification and revokes sessions on Judge deactivation', async () => {
    const selfDeactivate = await request(app)
      .post(`/api/v1/court-admin/users/${caAUserId}/deactivate`)
      .set('Authorization', `Bearer ${caAToken}`);
    expect(selfDeactivate.status).toBe(403);

    const peerDeactivate = await request(app)
      .post(`/api/v1/court-admin/users/${peerCaAUserId}/deactivate`)
      .set('Authorization', `Bearer ${caAToken}`);
    expect(peerDeactivate.status).toBe(403);

    // Judge logs in, gets cookie
    const judgeLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'judge1@alpha.court', password: 'JudgePass@123' });
    expect(judgeLogin.status).toBe(200);
    const judgeCookie = (judgeLogin.headers['set-cookie'] as unknown as string[]).find((c) =>
      c.startsWith('courtai_refresh='),
    );

    // Court Admin deactivates Judge -> revokes refresh tokens
    const deactivateJudge = await request(app)
      .post(`/api/v1/court-admin/users/${registeredJudgeId}/deactivate`)
      .set('Authorization', `Bearer ${caAToken}`);
    expect(deactivateJudge.status).toBe(200);
    expect(deactivateJudge.body.data.status).toBe('inactive');

    const judgeRefreshAfter = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', judgeCookie!);
    expect(judgeRefreshAfter.status).toBe(401);

    const judgeLoginBlocked = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'judge1@alpha.court', password: 'JudgePass@123' });
    expect(judgeLoginBlocked.status).toBe(403);

    // Reactivate Judge -> login works again
    const reactivateJudge = await request(app)
      .post(`/api/v1/court-admin/users/${registeredJudgeId}/activate`)
      .set('Authorization', `Bearer ${caAToken}`);
    expect(reactivateJudge.status).toBe(200);

    const judgeLoginRestored = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'judge1@alpha.court', password: 'JudgePass@123' });
    expect(judgeLoginRestored.status).toBe(200);
  });

  it('returns accurate court-scoped dashboard statistics and audit logs', async () => {
    const dash = await request(app)
      .get('/api/v1/court-admin/dashboard')
      .set('Authorization', `Bearer ${caAToken}`);

    expect(dash.status).toBe(200);
    expect(dash.body.data.court.id).toBe(courtAId);
    expect(dash.body.data.counts.totalJudges).toBe(1);
    expect(dash.body.data.counts.totalStaff).toBe(0);
    expect(dash.body.data.counts.activeUsers).toBe(1);
    expect(dash.body.data.counts.inactiveUsers).toBe(0);
    expect(dash.body.data.counts.pendingLicenses).toBe(0);
    expect(dash.body.data.recentAuditLogs.length).toBeGreaterThan(0);
  });
});
