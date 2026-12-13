import type express from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/db.js';
import { hashPassword, hashToken } from '../../src/utils/crypto.js';

const hasLiveDb = Boolean(process.env.RUN_DB_INTEGRATION_TESTS === 'true');

describe.skipIf(!hasLiveDb)('Super Admin & Auth PostgreSQL Integration', () => {
  let app: express.Express;
  let superAdminId = '';
  let superAdminToken = '';
  let courtId = '';
  let inviteToken = '';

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

    const passwordHash = await hashPassword('SuperPass@123');
    const sa = await prisma.user.create({
      data: {
        name: 'Test Super Admin',
        email: 'sa-test@courtai.local',
        passwordHash,
        globalRole: 'SUPER_ADMIN',
        status: 'active',
      },
    });
    superAdminId = sa.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('logs in, rotates refresh token, and revokes family on token reuse', async () => {
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'sa-test@courtai.local', password: 'SuperPass@123' });

    expect(loginRes.status).toBe(200);
    superAdminToken = loginRes.body.data.accessToken;
    const cookies = loginRes.headers['set-cookie'] as unknown as string[];
    const initialCookie = cookies.find((c) => c.startsWith('courtai_refresh='));
    expect(initialCookie).toBeTruthy();

    // First refresh succeeds and rotates cookie
    const refresh1 = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', initialCookie!);
    expect(refresh1.status).toBe(200);
    const rotatedCookies = refresh1.headers['set-cookie'] as unknown as string[];
    const rotatedCookie = rotatedCookies.find((c) => c.startsWith('courtai_refresh='));
    expect(rotatedCookie).toBeTruthy();
    expect(rotatedCookie).not.toBe(initialCookie);

    // Replaying the old (already rotated) cookie triggers family revocation (401)
    const replayRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', initialCookie!);
    expect(replayRes.status).toBe(401);

    // Even the newer rotated cookie in that compromised family is now revoked
    const afterReplay = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', rotatedCookie!);
    expect(afterReplay.status).toBe(401);
  });

  it('gets Super Admin dashboard counts (SA-01)', async () => {
    const dashRes = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${superAdminToken}`);

    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.counts.totalCourts).toBe(0);
  });

  it('creates & updates a court and writes audit log (SA-02, SA-04)', async () => {
    const res = await request(app)
      .post('/api/v1/admin/courts')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ name: 'Delhi District Court', code: 'DDC-01', location: 'New Delhi' });

    expect(res.status).toBe(201);
    courtId = res.body.data.id;

    const patchRes = await request(app)
      .patch(`/api/v1/admin/courts/${courtId}`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ location: 'New Delhi, Tis Hazari' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.location).toBe('New Delhi, Tis Hazari');

    const auditRes = await request(app)
      .get('/api/v1/admin/audit-logs?action=COURT_CREATED')
      .set('Authorization', `Bearer ${superAdminToken}`);

    expect(auditRes.status).toBe(200);
    expect(auditRes.body.data.length).toBeGreaterThanOrEqual(1);

    // Audit logs are read-only (no PATCH/DELETE endpoints)
    const delAudit = await request(app)
      .delete(`/api/v1/admin/audit-logs/${auditRes.body.data[0].id}`)
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(delAudit.status).toBe(404);
  });

  it('rejects expired Court Admin invitations (SA-03)', async () => {
    const rawExpired = 'expired-token-value-1234567890abcdef';
    await prisma.courtInvitation.create({
      data: {
        tokenHash: hashToken(rawExpired),
        courtId,
        email: 'expired@ddc.local',
        expiresAt: new Date(Date.now() - 60_000),
        createdBy: superAdminId,
      },
    });

    const res = await request(app).post('/api/v1/auth/invitations/accept').send({
      token: rawExpired,
      name: 'Expired Admin',
      email: 'expired@ddc.local',
      password: 'Password@123',
    });
    expect(res.status).toBe(400);
  });

  it('creates Court Admin invite, enforces atomic single-use under concurrency, rejects wrong email & reuse (SA-03)', async () => {
    const invRes = await request(app)
      .post('/api/v1/admin/invitations')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ courtId, email: 'admin@ddc.local', expiresInHours: 24 });

    expect(invRes.status).toBe(201);
    inviteToken = invRes.body.data.oneTimeToken;

    // Wrong email fails
    const wrongRes = await request(app).post('/api/v1/auth/invitations/accept').send({
      token: inviteToken,
      name: 'Wrong User',
      email: 'other@ddc.local',
      password: 'Password@123',
    });
    expect(wrongRes.status).toBe(400);

    // Concurrent race: two simultaneous acceptances -> exactly 1 succeeds, 1 fails
    const [r1, r2] = await Promise.all([
      request(app).post('/api/v1/auth/invitations/accept').send({
        token: inviteToken,
        name: 'DDC Admin',
        email: 'admin@ddc.local',
        password: 'Password@123',
      }),
      request(app).post('/api/v1/auth/invitations/accept').send({
        token: inviteToken,
        name: 'DDC Admin Duplicate',
        email: 'admin@ddc.local',
        password: 'Password@123',
      }),
    ]);

    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 400]);

    // Subsequent reuse also fails
    const reuseRes = await request(app).post('/api/v1/auth/invitations/accept').send({
      token: inviteToken,
      name: 'DDC Admin 3',
      email: 'admin@ddc.local',
      password: 'Password@123',
    });
    expect(reuseRes.status).toBe(400);
  });

  it('blocks Court Admin access, refresh, and login immediately when court is deactivated (DEC-05)', async () => {
    const caLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@ddc.local', password: 'Password@123' });
    expect(caLogin.status).toBe(200);
    const caToken = caLogin.body.data.accessToken;
    const caCookies = caLogin.headers['set-cookie'] as unknown as string[];
    const caRefreshCookie = caCookies.find((c) => c.startsWith('courtai_refresh='));

    // Court Admin cannot access Super Admin endpoints
    const forbiddenRes = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${caToken}`);
    expect(forbiddenRes.status).toBe(403);

    // Super Admin deactivates the court
    const deactRes = await request(app)
      .post(`/api/v1/admin/courts/${courtId}/deactivate`)
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(deactRes.status).toBe(200);

    // Existing access token is immediately rejected
    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${caToken}`);
    expect(meRes.status).toBe(401);

    // Existing refresh cookie is revoked
    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', caRefreshCookie!);
    expect(refreshRes.status).toBe(401);

    // New login attempt is blocked (403)
    const reloginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@ddc.local', password: 'Password@123' });
    expect(reloginRes.status).toBe(403);

    // Super Admin reactivates the court -> login restored & audit logged
    const actRes = await request(app)
      .post(`/api/v1/admin/courts/${courtId}/activate`)
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(actRes.status).toBe(200);
    expect(actRes.body.data.status).toBe('active');

    const restoredLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@ddc.local', password: 'Password@123' });
    expect(restoredLogin.status).toBe(200);
  });

  it('revokes refresh cookie and writes AUTH_LOGOUT audit log on logout', async () => {
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'sa-test@courtai.local', password: 'SuperPass@123' });
    expect(loginRes.status).toBe(200);
    const cookies = loginRes.headers['set-cookie'] as unknown as string[];
    const refreshCookie = cookies.find((c) => c.startsWith('courtai_refresh='));

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', refreshCookie!);
    expect(logoutRes.status).toBe(200);

    const logoutAudit = await prisma.auditLog.findFirst({
      where: { actorId: superAdminId, action: 'AUTH_LOGOUT' },
    });
    expect(logoutAudit).toBeTruthy();
  });
});
