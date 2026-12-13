import type express from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/db.js';
import { getDocumentIngestionQueue } from '../../src/config/queue.js';
import * as aiClient from '../../src/modules/ai-gateway/ai-gateway.client.js';
import { hashPassword } from '../../src/utils/crypto.js';

const hasLiveDb = Boolean(process.env.RUN_DB_INTEGRATION_TESTS === 'true');

describe.skipIf(!hasLiveDb)('Court Staff PostgreSQL, MinIO & BullMQ Integration', () => {
  let app: express.Express;
  let courtAId = '';
  let courtBId = '';
  let staffAToken = '';
  let staffBToken = '';
  let judgeAId = '';
  let judgeBId = '';
  let primaryCaseId = '';
  let firstHearingId = '';
  let uploadedDocId = '';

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

    const pwHash = await hashPassword('StaffPass@123');
    const [courtA, courtB] = await Promise.all([
      prisma.court.create({
        data: { name: 'Alpha Court', code: 'ALP-DC-01', location: 'Bengaluru', status: 'active' },
      }),
      prisma.court.create({
        data: { name: 'Beta Court', code: 'BET-DC-02', location: 'Pune', status: 'active' },
      }),
    ]);
    courtAId = courtA.id;
    courtBId = courtB.id;

    const [staffA, staffB, judgeA, judgeB] = await Promise.all([
      prisma.user.create({
        data: {
          name: 'Alpha Staff',
          email: 'staff-a@court.local',
          passwordHash: pwHash,
          globalRole: 'NONE',
          status: 'active',
        },
      }),
      prisma.user.create({
        data: {
          name: 'Beta Staff',
          email: 'staff-b@court.local',
          passwordHash: pwHash,
          globalRole: 'NONE',
          status: 'active',
        },
      }),
      prisma.user.create({
        data: {
          name: 'Alpha Judge',
          email: 'judge-a@court.local',
          passwordHash: pwHash,
          globalRole: 'NONE',
          status: 'active',
        },
      }),
      prisma.user.create({
        data: {
          name: 'Beta Judge',
          email: 'judge-b@court.local',
          passwordHash: pwHash,
          globalRole: 'NONE',
          status: 'active',
        },
      }),
    ]);
    judgeAId = judgeA.id;
    judgeBId = judgeB.id;

    await prisma.userCourtRole.createMany({
      data: [
        { userId: staffA.id, courtId: courtAId, role: 'COURT_STAFF', status: 'active' },
        { userId: staffB.id, courtId: courtBId, role: 'COURT_STAFF', status: 'active' },
        { userId: judgeA.id, courtId: courtAId, role: 'JUDGE', status: 'active' },
        { userId: judgeB.id, courtId: courtBId, role: 'JUDGE', status: 'active' },
      ],
    });

    const loginA = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'staff-a@court.local', password: 'StaffPass@123' });
    staffAToken = loginA.body.data.accessToken;

    const loginB = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'staff-b@court.local', password: 'StaffPass@123' });
    staffBToken = loginB.body.data.accessToken;
  });

  afterAll(async () => {
    await getDocumentIngestionQueue().close();
    await prisma.$disconnect();
  });

  it('auto-generates sequential {COURT_CODE}/{CASE_TYPE}/{YEAR}/{SEQ:05d} numbers safely under concurrency', async () => {
    const requests = Array.from({ length: 4 }, (_, idx) =>
      request(app)
        .post('/api/v1/cases')
        .set('Authorization', `Bearer ${staffAToken}`)
        .send({
          year: 2026,
          caseType: 'CIVIL',
          title: `Concurrent Civil Case ${idx + 1}`,
          filingDate: '2026-12-13',
          parties: { petitioner: `Petitioner ${idx + 1}`, respondent: `Respondent ${idx + 1}` },
        }),
    );

    const results = await Promise.all(requests);
    for (const r of results) {
      expect(r.status).toBe(201);
    }

    const numbers = results.map((r) => r.body.data.caseNumber as string).sort();
    expect(numbers).toEqual([
      'ALP-DC-01/CIVIL/2026/00001',
      'ALP-DC-01/CIVIL/2026/00002',
      'ALP-DC-01/CIVIL/2026/00003',
      'ALP-DC-01/CIVIL/2026/00004',
    ]);
    primaryCaseId = results[0].body.data.id;

    // Duplicate manual case number -> 409
    const dup = await request(app)
      .post('/api/v1/cases')
      .set('Authorization', `Bearer ${staffAToken}`)
      .send({
        caseNumber: 'ALP-DC-01/CIVIL/2026/00001',
        year: 2026,
        caseType: 'CIVIL',
        title: 'Duplicate Case',
        filingDate: '2026-12-13',
        parties: { petitioner: 'Petitioner Dup', respondent: 'Respondent Dup' },
      });
    expect(dup.status).toBe(409);

    // Idempotency-Key replay returns same case
    const idemPayload = {
      year: 2026,
      caseType: 'WRIT',
      title: 'Idempotent Writ Petition',
      filingDate: '2026-12-13',
      parties: { petitioner: 'Petitioner Writ', respondent: 'State of Karnataka' },
    };
    const k1 = await request(app)
      .post('/api/v1/cases')
      .set('Authorization', `Bearer ${staffAToken}`)
      .set('Idempotency-Key', 'idem-case-1')
      .send(idemPayload);
    const k2 = await request(app)
      .post('/api/v1/cases')
      .set('Authorization', `Bearer ${staffAToken}`)
      .set('Idempotency-Key', 'idem-case-1')
      .send(idemPayload);
    expect(k1.status).toBe(201);
    expect(k2.status).toBe(201);
    expect(k2.body.data.id).toBe(k1.body.data.id);
  });

  it('enforces case status state machine, Judge assignment grants, and cross-court isolation', async () => {
    const badTransition = await request(app)
      .post(`/api/v1/cases/${primaryCaseId}/status`)
      .set('Authorization', `Bearer ${staffAToken}`)
      .send({ status: 'disposed' });
    expect(badTransition.status).toBe(400);

    const okTransition = await request(app)
      .post(`/api/v1/cases/${primaryCaseId}/status`)
      .set('Authorization', `Bearer ${staffAToken}`)
      .send({ status: 'scrutiny', notes: 'Initial scrutiny started' });
    expect(okTransition.status).toBe(200);
    expect(okTransition.body.data.status).toBe('scrutiny');

    // Cannot assign Judge from Court B to Court A case
    const crossJudge = await request(app)
      .patch(`/api/v1/cases/${primaryCaseId}/assign-judge`)
      .set('Authorization', `Bearer ${staffAToken}`)
      .send({ judgeId: judgeBId });
    expect(crossJudge.status).toBe(400);

    // Assign Judge A -> creates CaseAccessGrant
    const assignOk = await request(app)
      .patch(`/api/v1/cases/${primaryCaseId}/assign-judge`)
      .set('Authorization', `Bearer ${staffAToken}`)
      .send({ judgeId: judgeAId });
    expect(assignOk.status).toBe(200);
    expect(assignOk.body.data.assignedJudgeId).toBe(judgeAId);

    // Court B Staff cannot read Court A case
    const crossRead = await request(app)
      .get(`/api/v1/cases/${primaryCaseId}`)
      .set('Authorization', `Bearer ${staffBToken}`);
    expect(crossRead.status).toBe(404);
  });

  it('enforces Judge ±30m hearing overlap under concurrency, ignores cancelled hearings, and avoids case grants', async () => {
    const slot = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const nearSlot = new Date(new Date(slot).getTime() + 15 * 60 * 1000).toISOString();

    const [h1, h2] = await Promise.all([
      request(app).post('/api/v1/hearings').set('Authorization', `Bearer ${staffAToken}`).send({
        caseId: primaryCaseId,
        judgeId: judgeAId,
        scheduledAt: slot,
        courtroom: 'Hall 1',
        purpose: 'First Hearing',
      }),
      request(app).post('/api/v1/hearings').set('Authorization', `Bearer ${staffAToken}`).send({
        caseId: primaryCaseId,
        judgeId: judgeAId,
        scheduledAt: nearSlot,
        courtroom: 'Hall 2',
        purpose: 'Conflicting Hearing',
      }),
    ]);

    const statuses = [h1.status, h2.status].sort();
    expect(statuses).toEqual([201, 409]);
    firstHearingId = (h1.status === 201 ? h1 : h2).body.data.id;

    // Cancel the scheduled hearing -> frees the ±30m slot
    const cancelRes = await request(app)
      .patch(`/api/v1/hearings/${firstHearingId}`)
      .set('Authorization', `Bearer ${staffAToken}`)
      .send({ status: 'cancelled' });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.status).toBe('cancelled');

    // Now scheduling in the same slot succeeds
    const rebookRes = await request(app)
      .post('/api/v1/hearings')
      .set('Authorization', `Bearer ${staffAToken}`)
      .send({
        caseId: primaryCaseId,
        judgeId: judgeAId,
        scheduledAt: slot,
        courtroom: 'Hall 1',
        purpose: 'Rebooked Hearing',
      });
    expect(rebookRes.status).toBe(201);
  });

  it('uploads PDF to private MinIO, rejects invalid files, enforces download isolation, and supports dashboard', async () => {
    const badFileRes = await request(app)
      .post(`/api/v1/cases/${primaryCaseId}/documents`)
      .set('Authorization', `Bearer ${staffAToken}`)
      .field('title', 'Invalid File')
      .field('documentType', 'pleading')
      .attach('file', Buffer.from('NOT-A-PDF'), {
        filename: 'bad.pdf',
        contentType: 'application/pdf',
      });
    expect(badFileRes.status).toBe(400);

    const validPdf = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n');
    const uploadRes = await request(app)
      .post(`/api/v1/cases/${primaryCaseId}/documents`)
      .set('Authorization', `Bearer ${staffAToken}`)
      .field('title', 'Plaint Petition')
      .field('documentType', 'pleading')
      .field('visibility', 'private')
      .attach('file', validPdf, {
        filename: 'plaint.pdf',
        contentType: 'application/pdf',
      });
    expect(uploadRes.status).toBe(201);
    expect(uploadRes.body.data.status).toBe('queued');
    uploadedDocId = uploadRes.body.data.id;

    const storedRow = await prisma.document.findUnique({ where: { id: uploadedDocId } });
    expect(storedRow?.storageProvider).toBe('minio');

    // Run BullMQ worker briefly to verify queued -> ready transition against MinIO + Redis
    const aiSpy = vi.spyOn(aiClient, 'ingestDocumentInAiService').mockResolvedValue({
      page_count: 1,
      pages: [
        {
          page_number: 1,
          extracted_text: 'Plaint Petition test text',
          extraction_method: 'selectable',
          confidence: 1.0,
        },
      ],
      chunks: [
        {
          page_number: 1,
          chunk_index: 0,
          char_start: 0,
          char_end: 25,
          content: 'Plaint Petition test text',
          vector_id: 'vec-test-1',
        },
      ],
      embedding_model: 'gemini-embedding-001',
    });
    const { startDocumentIngestionWorker } = await import('../../src/worker.js');
    const worker = startDocumentIngestionWorker();
    for (let i = 0; i < 30; i += 1) {
      const check = await prisma.document.findUnique({ where: { id: uploadedDocId } });
      if (check?.status === 'ready') break;
      await new Promise((r) => setTimeout(r, 150));
    }
    await worker.close();
    aiSpy.mockRestore();
    const readyRow = await prisma.document.findUnique({ where: { id: uploadedDocId } });
    expect(readyRow?.status).toBe('ready');

    // Authorized Court A Staff download succeeds
    const dlOk = await request(app)
      .get(`/api/v1/documents/${uploadedDocId}/download`)
      .set('Authorization', `Bearer ${staffAToken}`);
    expect(dlOk.status).toBe(200);
    expect(dlOk.headers['content-type']).toContain('application/pdf');

    // Cross-court download returns 404
    const dlCross = await request(app)
      .get(`/api/v1/documents/${uploadedDocId}/download`)
      .set('Authorization', `Bearer ${staffBToken}`);
    expect(dlCross.status).toBe(404);

    // Dashboard reflects live counts
    const dash = await request(app)
      .get('/api/v1/staff/dashboard')
      .set('Authorization', `Bearer ${staffAToken}`);
    expect(dash.status).toBe(200);
    expect(dash.body.data.court.id).toBe(courtAId);
    expect(dash.body.data.counts.totalCases).toBe(5);
    expect(dash.body.data.counts.upcomingHearings).toBe(1);
  }, 15_000);
});
