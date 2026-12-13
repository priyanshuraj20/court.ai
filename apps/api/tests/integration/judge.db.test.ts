import type express from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/db.js';
import { hashPassword } from '../../src/utils/crypto.js';

const hasLiveDb = Boolean(process.env.RUN_DB_INTEGRATION_TESTS === 'true');

describe.skipIf(!hasLiveDb)('Judge PostgreSQL & MinIO Integration', () => {
  let app: express.Express;
  let courtAId = '';
  let courtBId = '';
  let staffAToken = '';
  let staffBToken = '';
  let judgeAToken = '';
  let judgeBToken = '';
  let judgeAId = '';
  let judgeBId = '';
  let assignedCaseId = '';
  let unassignedCaseId = '';
  let grantedCaseId = '';
  let courtBCaseId = '';
  let hearingAId = '';
  let assignedDocId = '';
  let unassignedDocId = '';
  let courtBDocId = '';
  let accessGrantId = '';

  beforeAll(async () => {
    app = createApp();
    await prisma.$connect();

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

    const pwHash = await hashPassword('JudgePass@123');
    const [courtA, courtB] = await Promise.all([
      prisma.court.create({
        data: { name: 'Judge Alpha Court', code: 'JDG-ALP-01', location: 'Bengaluru', status: 'active' },
      }),
      prisma.court.create({
        data: { name: 'Judge Beta Court', code: 'JDG-BET-02', location: 'Pune', status: 'active' },
      }),
    ]);
    courtAId = courtA.id;
    courtBId = courtB.id;

    const [staffA, staffB, judgeA, judgeB] = await Promise.all([
      prisma.user.create({
        data: { name: 'Staff A', email: 'jtest-staff-a@court.local', passwordHash: pwHash, globalRole: 'NONE', status: 'active' },
      }),
      prisma.user.create({
        data: { name: 'Staff B', email: 'jtest-staff-b@court.local', passwordHash: pwHash, globalRole: 'NONE', status: 'active' },
      }),
      prisma.user.create({
        data: { name: 'Judge A', email: 'jtest-judge-a@court.local', passwordHash: pwHash, globalRole: 'NONE', status: 'active' },
      }),
      prisma.user.create({
        data: { name: 'Judge B', email: 'jtest-judge-b@court.local', passwordHash: pwHash, globalRole: 'NONE', status: 'active' },
      }),
    ]);

    judgeAId = judgeA.id;
    judgeBId = judgeB.id;

    await prisma.userCourtRole.createMany({
      data: [
        { userId: staffA.id, courtId: courtAId, role: 'COURT_STAFF', status: 'active' },
        { userId: staffB.id, courtId: courtBId, role: 'COURT_STAFF', status: 'active' },
        { userId: judgeA.id, courtId: courtAId, role: 'JUDGE', status: 'active' },
        { userId: judgeB.id, courtId: courtAId, role: 'JUDGE', status: 'active' },
      ],
    });

    const login = async (email: string) => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ email, password: 'JudgePass@123' });
      expect(res.status).toBe(200);
      return res.body.data.accessToken as string;
    };

    [staffAToken, staffBToken, judgeAToken, judgeBToken] = await Promise.all([
      login('jtest-staff-a@court.local'),
      login('jtest-staff-b@court.local'),
      login('jtest-judge-a@court.local'),
      login('jtest-judge-b@court.local'),
    ]);

    const createCase = async (token: string, title: string, assignedJudgeId?: string) => {
      const res = await request(app)
        .post('/api/v1/cases')
        .set('Authorization', `Bearer ${token}`)
        .send({
          year: 2026,
          caseType: 'CIVIL',
          title,
          filingDate: '2026-06-01',
          assignedJudgeId: assignedJudgeId ?? null,
          parties: { petitioner: 'Petitioner One', respondent: 'Respondent One' },
        });
      expect(res.status).toBe(201);
      return res.body.data.id as string;
    };

    assignedCaseId = await createCase(staffAToken, 'Assigned Case Alpha', judgeAId);
    unassignedCaseId = await createCase(staffAToken, 'Unassigned Case Alpha', judgeBId);
    grantedCaseId = await createCase(staffAToken, 'Granted Case Alpha');
    courtBCaseId = await createCase(staffBToken, 'Cross-Court Case Beta');

    const grant = await prisma.caseAccessGrant.create({
      data: {
        caseId: grantedCaseId,
        userId: judgeAId,
        accessType: 'judge_assignment',
        grantedBy: staffA.id,
      },
    });
    accessGrantId = grant.id;

    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const hearingRes = await request(app)
      .post('/api/v1/hearings')
      .set('Authorization', `Bearer ${staffAToken}`)
      .send({
        caseId: assignedCaseId,
        judgeId: judgeAId,
        scheduledAt: tomorrow,
        courtroom: 'Court Hall 1',
        purpose: 'Arguments',
      });
    expect(hearingRes.status).toBe(201);
    hearingAId = hearingRes.body.data.id;

    const uploadDoc = async (token: string, caseId: string, title: string) => {
      const pdfBytes = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n');
      const res = await request(app)
        .post(`/api/v1/cases/${caseId}/documents`)
        .set('Authorization', `Bearer ${token}`)
        .field('title', title)
        .field('documentType', 'pleading')
        .attach('file', pdfBytes, 'pleading.pdf');
      expect(res.status).toBe(201);
      return res.body.data.id as string;
    };

    assignedDocId = await uploadDoc(staffAToken, assignedCaseId, 'Assigned Pleading');
    unassignedDocId = await uploadDoc(staffAToken, unassignedCaseId, 'Unassigned Pleading');
    courtBDocId = await uploadDoc(staffBToken, courtBCaseId, 'Beta Pleading');
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('returns Judge dashboard counts scoped to assigned cases and hearings', async () => {
    const res = await request(app)
      .get('/api/v1/judge/dashboard')
      .set('Authorization', `Bearer ${judgeAToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.court.id).toBe(courtAId);
    expect(res.body.data.counts.assignedCases).toBe(2); // assignedCaseId + grantedCaseId
    expect(res.body.data.counts.upcomingHearings).toBe(1);
  });

  it('lists only assigned and granted cases for Judge A', async () => {
    const res = await request(app)
      .get('/api/v1/judge/cases')
      .set('Authorization', `Bearer ${judgeAToken}`);

    expect(res.status).toBe(200);
    const ids = (res.body.data as Array<{ id: string }>).map((c) => c.id);
    expect(ids).toContain(assignedCaseId);
    expect(ids).toContain(grantedCaseId);
    expect(ids).not.toContain(unassignedCaseId);
    expect(ids).not.toContain(courtBCaseId);
  });

  it('blocks unassigned Judge in same court (403) and cross-court case (404)', async () => {
    const resSameCourt = await request(app)
      .get(`/api/v1/judge/cases/${unassignedCaseId}`)
      .set('Authorization', `Bearer ${judgeAToken}`);
    expect(resSameCourt.status).toBe(403);

    const resCrossCourt = await request(app)
      .get(`/api/v1/judge/cases/${courtBCaseId}`)
      .set('Authorization', `Bearer ${judgeAToken}`);
    expect(resCrossCourt.status).toBe(404);

    // Judge B can access unassignedCaseId (which is assigned to Judge B)
    const resJudgeB = await request(app)
      .get(`/api/v1/judge/cases/${unassignedCaseId}`)
      .set('Authorization', `Bearer ${judgeBToken}`);
    expect(resJudgeB.status).toBe(200);
  });

  it('lists and retrieves Judge hearing detail', async () => {
    const listRes = await request(app)
      .get('/api/v1/judge/hearings?scope=upcoming')
      .set('Authorization', `Bearer ${judgeAToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.length).toBe(1);

    const detailRes = await request(app)
      .get(`/api/v1/judge/hearings/${hearingAId}`)
      .set('Authorization', `Bearer ${judgeAToken}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.id).toBe(hearingAId);
    expect(detailRes.body.data.transcript).toBeNull();
  });

  it('allows downloading document from assigned case and blocks unassigned/cross-court docs', async () => {
    const okRes = await request(app)
      .get(`/api/v1/judge/documents/${assignedDocId}/download`)
      .set('Authorization', `Bearer ${judgeAToken}`);
    expect(okRes.status).toBe(200);
    expect(okRes.headers['content-type']).toContain('application/pdf');

    const forbiddenRes = await request(app)
      .get(`/api/v1/judge/documents/${unassignedDocId}/download`)
      .set('Authorization', `Bearer ${judgeAToken}`);
    expect(forbiddenRes.status).toBe(403);

    const notFoundRes = await request(app)
      .get(`/api/v1/judge/documents/${courtBDocId}/download`)
      .set('Authorization', `Bearer ${judgeAToken}`);
    expect(notFoundRes.status).toBe(404);
  });

  it('revoking CaseAccessGrant immediately blocks Judge access', async () => {
    await prisma.caseAccessGrant.update({
      where: { id: accessGrantId },
      data: { revokedAt: new Date() },
    });

    const res = await request(app)
      .get(`/api/v1/judge/cases/${grantedCaseId}`)
      .set('Authorization', `Bearer ${judgeAToken}`);
    expect(res.status).toBe(403);
  });
});
