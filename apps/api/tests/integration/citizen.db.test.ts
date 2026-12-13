import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/db.js';
import { getDocumentIngestionQueue } from '../../src/config/queue.js';
import { hashPassword } from '../../src/utils/crypto.js';

const RUN_DB = process.env.RUN_DB_INTEGRATION_TESTS === 'true';

describe.skipIf(!RUN_DB)('Public Search, Citizen Portal & Notifications Integration', () => {
  const app = createApp();
  const suffix = Date.now().toString(36);
  let courtId = '';
  let staffToken = '';
  let citizenToken = '';
  let citizenId = '';
  let otherCitizenToken = '';
  let publicCaseId = '';
  let restrictedCaseId = '';
  let citizenDocId = '';

  const staffEmail = `staff-cit-${suffix}@courtai.test`;
  const citizenEmail = `citizen-${suffix}@courtai.test`;
  const otherCitizenEmail = `citizen-other-${suffix}@courtai.test`;
  const password = 'Password123!';

  beforeAll(async () => {
    const court = await prisma.court.create({
      data: {
        name: `Citizen Test Court ${suffix}`,
        code: `CTC-${suffix}`.slice(0, 20).toUpperCase(),
        location: 'Bengaluru',
        status: 'active',
      },
    });
    courtId = court.id;

    const passwordHash = await hashPassword(password);
    const staff = await prisma.user.create({
      data: {
        name: 'Staff Citizen Test',
        email: staffEmail,
        passwordHash,
        globalRole: 'NONE',
        status: 'active',
      },
    });
    await prisma.userCourtRole.create({
      data: { userId: staff.id, courtId, role: 'COURT_STAFF', status: 'active' },
    });

    const staffLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: staffEmail, password });
    staffToken = staffLogin.body.data.accessToken;

    const pubRes = await request(app)
      .post('/api/v1/cases')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        title: `Public Civic Dispute ${suffix}`,
        year: 2026,
        caseType: 'CIVIL',
        filingDate: '2026-12-01',
        visibility: 'public',
        publicPartiesSummary: 'Resident Welfare Assoc. vs Municipal Corp.',
        parties: { petitioner: 'Secret Petitioner', respondent: 'Secret Respondent' },
      });
    expect(pubRes.status).toBe(201);
    publicCaseId = pubRes.body.data.id;

    const restRes = await request(app)
      .post('/api/v1/cases')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        title: `Restricted Family Matter ${suffix}`,
        year: 2026,
        caseType: 'FAMILY',
        filingDate: '2026-12-01',
        visibility: 'restricted',
        parties: { petitioner: 'Private A', respondent: 'Private B' },
      });
    expect(restRes.status).toBe(201);
    restrictedCaseId = restRes.body.data.id;
  });

  afterAll(async () => {
    if (citizenId) {
      await prisma.notification.deleteMany({ where: { recipientId: citizenId } });
      await prisma.caseTracking.deleteMany({ where: { citizenUserId: citizenId } });
      await prisma.document.deleteMany({ where: { ownerId: citizenId } });
    }
    if (courtId) {
      await prisma.caseSequence.deleteMany({ where: { courtId } });
      await prisma.case.deleteMany({ where: { courtId } });
      await prisma.userCourtRole.deleteMany({ where: { courtId } });
      await prisma.auditLog.deleteMany({ where: { courtId } });
      await prisma.court.deleteMany({ where: { id: courtId } });
    }
    await prisma.user.deleteMany({
      where: { email: { in: [staffEmail, citizenEmail, otherCitizenEmail] } },
    });
    await getDocumentIngestionQueue().close();
    await prisma.$disconnect();
  });

  it('exposes only public cases on unauthenticated search and hides restricted cases & private fields', async () => {
    const searchRes = await request(app).get(`/api/v1/public/cases?q=${suffix}`);
    expect(searchRes.status).toBe(200);
    const ids = (searchRes.body.data as Array<{ id: string }>).map((c) => c.id);
    expect(ids).toContain(publicCaseId);
    expect(ids).not.toContain(restrictedCaseId);

    const detailRes = await request(app).get(`/api/v1/public/cases/${publicCaseId}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.publicPartiesSummary).toBe('Resident Welfare Assoc. vs Municipal Corp.');
    expect(detailRes.body.data.parties).toBeUndefined();

    const hiddenRes = await request(app).get(`/api/v1/public/cases/${restrictedCaseId}`);
    expect(hiddenRes.status).toBe(404);
  });

  it('registers citizen, tracks public case, and receives notification on public status update', async () => {
    const regRes = await request(app).post('/api/v1/auth/register/citizen').send({
      name: 'Asha Citizen',
      email: citizenEmail,
      password,
      preferredLanguage: 'en',
    });
    expect(regRes.status).toBe(201);
    citizenToken = regRes.body.data.accessToken;
    citizenId = regRes.body.data.user.id;
    expect(regRes.body.data.user.role).toBe('CITIZEN');

    const regOther = await request(app).post('/api/v1/auth/register/citizen').send({
      name: 'Other Citizen',
      email: otherCitizenEmail,
      password,
    });
    expect(regOther.status).toBe(201);
    otherCitizenToken = regOther.body.data.accessToken;

    const restrictedTrack = await request(app)
      .post('/api/v1/citizen/tracked-cases')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({ caseId: restrictedCaseId });
    expect(restrictedTrack.status).toBe(404);

    const trackRes = await request(app)
      .post('/api/v1/citizen/tracked-cases')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({ caseId: publicCaseId, inApp: true, email: false });
    expect(trackRes.status).toBe(201);

    const statusRes = await request(app)
      .post(`/api/v1/cases/${publicCaseId}/status`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ status: 'scrutiny' });
    expect(statusRes.status).toBe(200);

    const notifRes = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${citizenToken}`);
    expect(notifRes.status).toBe(200);
    expect(notifRes.body.data.unreadCount).toBeGreaterThanOrEqual(1);
    const notifId = notifRes.body.data.notifications[0].id;

    const readRes = await request(app)
      .patch(`/api/v1/notifications/${notifId}/read`)
      .set('Authorization', `Bearer ${citizenToken}`);
    expect(readRes.status).toBe(200);
    expect(readRes.body.data.readAt).toBeTruthy();
  });

  it('uploads private citizen PDF, enforces cross-user isolation, and deletes cleanly', async () => {
    const pdfBytes = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n');
    const upRes = await request(app)
      .post('/api/v1/citizen/documents')
      .set('Authorization', `Bearer ${citizenToken}`)
      .field('title', 'Court Notice Order')
      .attach('file', pdfBytes, { filename: 'notice.pdf', contentType: 'application/pdf' });

    expect(upRes.status).toBe(201);
    citizenDocId = upRes.body.data.id;

    const otherDl = await request(app)
      .get(`/api/v1/citizen/documents/${citizenDocId}/download`)
      .set('Authorization', `Bearer ${otherCitizenToken}`);
    expect(otherDl.status).toBe(404);

    const ownDl = await request(app)
      .get(`/api/v1/citizen/documents/${citizenDocId}/download`)
      .set('Authorization', `Bearer ${citizenToken}`);
    expect(ownDl.status).toBe(200);

    const delRes = await request(app)
      .delete(`/api/v1/citizen/documents/${citizenDocId}`)
      .set('Authorization', `Bearer ${citizenToken}`);
    expect(delRes.status).toBe(204);
  });
});
