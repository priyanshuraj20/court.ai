import type express from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/db.js';
import { hashPassword } from '../../src/utils/crypto.js';

const hasLiveDb = Boolean(process.env.RUN_DB_INTEGRATION_TESTS === 'true');

describe.skipIf(!hasLiveDb)('Lawyer Verification, Access Grants & Private Docs Integration', () => {
  let app: express.Express;
  let superAdminToken = '';
  let staffToken = '';
  let lawyer1Token = '';
  let lawyer2Token = '';
  let lawyer1UserId = '';
  let lawyer1ProfileId = '';
  let grantedCaseId = '';
  let ungrantedCaseId = '';
  let grantId = '';
  let privateDocId = '';

  beforeAll(async () => {
    app = createApp();
    await prisma.$connect();

    await prisma.lawyerProfile.deleteMany();
    await prisma.summary.deleteMany();
    await prisma.transcriptSegment.deleteMany();
    await prisma.transcript.deleteMany();
    await prisma.documentChunk.deleteMany();
    await prisma.documentPage.deleteMany();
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

    const pwHash = await hashPassword('LawyerPass@123');
    const court = await prisma.court.create({
      data: { name: 'Lawyer Test Court', code: 'LWR-DC-01', location: 'Bengaluru', status: 'active' },
    });
    const [sa, staff] = await Promise.all([
      prisma.user.create({
        data: { name: 'SA', email: 'ltest-sa@court.local', passwordHash: pwHash, globalRole: 'SUPER_ADMIN', status: 'active' },
      }),
      prisma.user.create({
        data: { name: 'Staff', email: 'ltest-staff@court.local', passwordHash: pwHash, globalRole: 'NONE', status: 'active' },
      }),
    ]);
    await prisma.userCourtRole.create({
      data: { userId: staff.id, courtId: court.id, role: 'COURT_STAFF', status: 'active' },
    });

    const login = async (email: string) => {
      const r = await request(app).post('/api/v1/auth/login').send({ email, password: 'LawyerPass@123' });
      expect(r.status).toBe(200);
      return r.body.data.accessToken as string;
    };
    superAdminToken = await login(sa.email);
    staffToken = await login(staff.email);

    const makeCase = async (title: string) => {
      const r = await request(app)
        .post('/api/v1/cases')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          year: 2026,
          caseType: 'CIVIL',
          title,
          filingDate: '2026-06-05',
          parties: { petitioner: 'P1', respondent: 'R1' },
        });
      expect(r.status).toBe(201);
      return r.body.data.id as string;
    };

    grantedCaseId = await makeCase('Granted Civil Suit');
    ungrantedCaseId = await makeCase('Ungranted Civil Suit');
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('registers Lawyer as pending and blocks operational APIs until Super Admin approves', async () => {
    const reg1 = await request(app).post('/api/v1/auth/register/lawyer').send({
      name: 'Adv. One',
      email: 'lawyer1@chambers.local',
      password: 'LawyerPass@123',
      enrolmentNumber: 'KAR/1001/2026',
    });
    expect(reg1.status).toBe(201);
    lawyer1Token = reg1.body.data.accessToken;
    lawyer1UserId = reg1.body.data.user.id;

    const reg2 = await request(app).post('/api/v1/auth/register/lawyer').send({
      name: 'Adv. Two',
      email: 'lawyer2@chambers.local',
      password: 'LawyerPass@123',
      enrolmentNumber: 'KAR/1002/2026',
    });
    expect(reg2.status).toBe(201);
    lawyer2Token = reg2.body.data.accessToken;

    const statusRes = await request(app)
      .get('/api/v1/lawyer/status')
      .set('Authorization', `Bearer ${lawyer1Token}`);
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.verificationStatus).toBe('pending');
    lawyer1ProfileId = statusRes.body.data.id;

    const blockedDash = await request(app)
      .get('/api/v1/lawyer/dashboard')
      .set('Authorization', `Bearer ${lawyer1Token}`);
    expect(blockedDash.status).toBe(403);

    const approveRes = await request(app)
      .patch(`/api/v1/admin/lawyers/${lawyer1ProfileId}/verify`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ verificationStatus: 'approved' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.verificationStatus).toBe('approved');

    const okDash = await request(app)
      .get('/api/v1/lawyer/dashboard')
      .set('Authorization', `Bearer ${lawyer1Token}`);
    expect(okDash.status).toBe(200);
  });

  it('grants and revokes Lawyer case access from Court Staff and enforces isolation', async () => {
    const grantRes = await request(app)
      .post(`/api/v1/cases/${grantedCaseId}/access-grants`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ lawyerUserId: lawyer1UserId, accessType: 'lawyer_representation' });
    expect(grantRes.status).toBe(201);
    grantId = grantRes.body.data.id;

    const okCase = await request(app)
      .get(`/api/v1/lawyer/cases/${grantedCaseId}`)
      .set('Authorization', `Bearer ${lawyer1Token}`);
    expect(okCase.status).toBe(200);

    const deniedCase = await request(app)
      .get(`/api/v1/lawyer/cases/${ungrantedCaseId}`)
      .set('Authorization', `Bearer ${lawyer1Token}`);
    expect(deniedCase.status).toBe(403);

    // Lawyer uploads private PDF, downloads it, then deletes it
    const pdfBytes = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n');
    const upRes = await request(app)
      .post('/api/v1/lawyer/documents')
      .set('Authorization', `Bearer ${lawyer1Token}`)
      .field('title', 'Client Brief')
      .field('documentType', 'personal_upload')
      .field('caseId', grantedCaseId)
      .attach('file', pdfBytes, 'brief.pdf');
    expect(upRes.status).toBe(201);
    privateDocId = upRes.body.data.id;

    const dlRes = await request(app)
      .get(`/api/v1/lawyer/documents/${privateDocId}/download`)
      .set('Authorization', `Bearer ${lawyer1Token}`);
    expect(dlRes.status).toBe(200);

    // Unapproved lawyer2 cannot access
    const l2Denied = await request(app)
      .get(`/api/v1/lawyer/documents/${privateDocId}/download`)
      .set('Authorization', `Bearer ${lawyer2Token}`);
    expect(l2Denied.status).toBe(403);

    const delRes = await request(app)
      .delete(`/api/v1/lawyer/documents/${privateDocId}`)
      .set('Authorization', `Bearer ${lawyer1Token}`);
    expect(delRes.status).toBe(200);

    // Revoke grant -> immediate 403
    const revRes = await request(app)
      .delete(`/api/v1/cases/${grantedCaseId}/access-grants/${grantId}`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(revRes.status).toBe(200);

    const postRevoke = await request(app)
      .get(`/api/v1/lawyer/cases/${grantedCaseId}`)
      .set('Authorization', `Bearer ${lawyer1Token}`);
    expect(postRevoke.status).toBe(403);
  });
});
