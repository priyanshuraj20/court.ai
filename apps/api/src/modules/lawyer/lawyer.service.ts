import type {
  CaseAiCompareResponseDTO,
  CaseAiQaResponseDTO,
  CaseDTO,
  CaseDetailDTO,
  CaseEventDTO,
  CitationDTO,
  DocumentDTO,
  DocumentExtractResponseDTO,
  DocumentSummaryResponseDTO,
  LawyerDashboardDTO,
  LawyerProfileDTO,
  PaginationMeta,
} from '@court-ai/shared-types';
import type { Prisma } from '@prisma/client';
import { createHash, randomUUID } from 'node:crypto';
import type { Readable } from 'node:stream';
import { prisma } from '../../config/db.js';
import { getEnv } from '../../config/env.js';
import { enqueueDocumentIngestion } from '../../config/queue.js';
import {
  deletePrivateDocument,
  getPrivateDocumentStream,
  putPrivateDocument,
} from '../../config/storage.js';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../../utils/errors.js';
import {
  compareDocumentsInAiService,
  deleteDocumentVectorsInAiService,
  extractDocumentInAiService,
  ragQaInAiService,
  summarizeDocumentInAiService,
} from '../ai-gateway/ai-gateway.client.js';
import { recordAudit } from '../audit/audit.service.js';
import { mapCase, mapDocument, mapHearing } from '../cases/cases.service.js';
import { validatePdfUpload } from '../documents/documents.validation.js';

function activeGrantFilter(lawyerUserId: string, now = new Date()): Prisma.CaseAccessGrantWhereInput {
  return {
    userId: lawyerUserId,
    revokedAt: null,
    accessType: { in: ['lawyer_representation', 'read_only'] },
    OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
  };
}

export async function getLawyerStatus(userId: string): Promise<LawyerProfileDTO> {
  const profile = await prisma.lawyerProfile.findUnique({
    where: { userId },
    include: { user: { select: { name: true, email: true } } },
  });
  if (!profile) {
    throw new NotFoundError('Lawyer profile not found');
  }
  return {
    id: profile.id,
    userId: profile.userId,
    name: profile.user.name,
    email: profile.user.email,
    enrolmentNumber: profile.enrolmentNumber,
    verificationStatus: profile.verificationStatus,
    reviewedBy: profile.reviewedBy,
    reviewedAt: profile.reviewedAt ? profile.reviewedAt.toISOString() : null,
    rejectionReason: profile.rejectionReason,
    createdAt: profile.createdAt.toISOString(),
    updatedAt: profile.updatedAt.toISOString(),
  };
}

async function assertLawyerCaseGrant(lawyerUserId: string, caseId: string) {
  const grant = await prisma.caseAccessGrant.findFirst({
    where: {
      caseId,
      ...activeGrantFilter(lawyerUserId),
      caseRecord: { court: { status: 'active' } },
    },
    include: {
      caseRecord: { select: { id: true, courtId: true, caseNumber: true, title: true } },
    },
  });
  if (!grant) {
    throw new ForbiddenError('You do not have an active access grant for this case');
  }
  return grant;
}

export async function getLawyerDashboard(userId: string): Promise<LawyerDashboardDTO> {
  const status = await getLawyerStatus(userId);
  const now = new Date();
  const grantWhere = activeGrantFilter(userId, now);

  const [grantedCases, privateDocuments, readyDocuments, recentCaseRows, recentDocRows] =
    await Promise.all([
      prisma.case.count({
        where: {
          court: { status: 'active' },
          accessGrants: { some: grantWhere },
        },
      }),
      prisma.document.count({
        where: { ownerId: userId, deletedAt: null },
      }),
      prisma.document.count({
        where: { ownerId: userId, deletedAt: null, status: 'ready' },
      }),
      prisma.case.findMany({
        where: {
          court: { status: 'active' },
          accessGrants: { some: grantWhere },
        },
        include: { assignedJudge: { select: { name: true } } },
        orderBy: { updatedAt: 'desc' },
        take: 5,
      }),
      prisma.document.findMany({
        where: { ownerId: userId, deletedAt: null },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
    ]);

  return {
    verificationStatus: status.verificationStatus,
    enrolmentNumber: status.enrolmentNumber,
    rejectionReason: status.rejectionReason,
    counts: { grantedCases, privateDocuments, readyDocuments },
    recentCases: recentCaseRows.map(mapCase),
    recentDocuments: recentDocRows.map(mapDocument),
  };
}

export async function listLawyerCases(
  userId: string,
  params: { page: number; pageSize: number; search?: string },
): Promise<{ items: CaseDTO[]; meta: PaginationMeta }> {
  const grantWhere = activeGrantFilter(userId);
  const where: Prisma.CaseWhereInput = {
    court: { status: 'active' },
    accessGrants: { some: grantWhere },
    ...(params.search
      ? {
          OR: [
            { caseNumber: { contains: params.search, mode: 'insensitive' } },
            { title: { contains: params.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [total, rows] = await Promise.all([
    prisma.case.count({ where }),
    prisma.case.findMany({
      where,
      include: { assignedJudge: { select: { name: true } } },
      orderBy: { updatedAt: 'desc' },
      skip: (params.page - 1) * params.pageSize,
      take: params.pageSize,
    }),
  ]);

  return {
    items: rows.map(mapCase),
    meta: {
      page: params.page,
      pageSize: params.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / params.pageSize)),
    },
  };
}

export async function getLawyerCaseDetail(userId: string, caseId: string): Promise<CaseDetailDTO> {
  await assertLawyerCaseGrant(userId, caseId);

  const row = await prisma.case.findUnique({
    where: { id: caseId },
    include: {
      assignedJudge: { select: { name: true } },
      events: {
        include: { actor: { select: { name: true } } },
        orderBy: { eventTime: 'desc' },
        take: 40,
      },
      hearings: {
        include: {
          caseRecord: { select: { caseNumber: true, title: true } },
          judge: { select: { name: true } },
        },
        orderBy: { scheduledAt: 'desc' },
      },
      documents: {
        where: {
          deletedAt: null,
          OR: [{ ownerId: userId }, { visibility: { in: ['case_shared', 'public'] } }],
        },
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  if (!row) {
    throw new NotFoundError('Case not found');
  }

  const events: CaseEventDTO[] = row.events.map((ev) => ({
    id: ev.id,
    caseId: ev.caseId,
    eventType: ev.eventType,
    actorId: ev.actorId,
    actorName: ev.actor?.name ?? null,
    visibility: ev.visibility,
    eventTime: ev.eventTime.toISOString(),
    details: (ev.detailsJson as Record<string, unknown>) ?? {},
    createdAt: ev.createdAt.toISOString(),
  }));

  return {
    ...mapCase(row),
    events,
    hearings: row.hearings.map(mapHearing),
    documents: row.documents.map(mapDocument),
  };
}

export async function listLawyerDocuments(
  userId: string,
  params: { page: number; pageSize: number; caseId?: string },
): Promise<{ items: DocumentDTO[]; meta: PaginationMeta }> {
  if (params.caseId) {
    await assertLawyerCaseGrant(userId, params.caseId);
  }

  const where: Prisma.DocumentWhereInput = {
    deletedAt: null,
    ...(params.caseId
      ? {
          caseId: params.caseId,
          OR: [{ ownerId: userId }, { visibility: { in: ['case_shared', 'public'] } }],
        }
      : { ownerId: userId }),
  };

  const [total, rows] = await Promise.all([
    prisma.document.count({ where }),
    prisma.document.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (params.page - 1) * params.pageSize,
      take: params.pageSize,
    }),
  ]);

  return {
    items: rows.map(mapDocument),
    meta: {
      page: params.page,
      pageSize: params.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / params.pageSize)),
    },
  };
}

export async function uploadLawyerDocument(params: {
  userId: string;
  title: string;
  documentType: DocumentDTO['documentType'];
  caseId?: string;
  file: Express.Multer.File;
  correlationId?: string;
}): Promise<DocumentDTO> {
  const env = getEnv();
  validatePdfUpload({
    originalname: params.file.originalname,
    mimetype: params.file.mimetype,
    size: params.file.size,
    buffer: params.file.buffer,
    maxBytes: env.MAX_UPLOAD_MB * 1024 * 1024,
  });

  let courtId: string | null = null;
  if (params.caseId) {
    const grant = await assertLawyerCaseGrant(params.userId, params.caseId);
    courtId = grant.caseRecord.courtId;
  }

  const objectKey = `lawyers/${params.userId}/${randomUUID()}.pdf`;
  const checksumSha256 = createHash('sha256').update(params.file.buffer).digest('hex');

  const { storageProvider } = await putPrivateDocument({
    key: objectKey,
    body: params.file.buffer,
    contentType: 'application/pdf',
    correlationId: params.correlationId,
  });

  let doc;
  try {
    doc = await prisma.$transaction(async (tx) => {
      const created = await tx.document.create({
        data: {
          caseId: params.caseId ?? null,
          courtId,
          ownerId: params.userId,
          title: params.title,
          documentType: params.documentType,
          storageProvider,
          objectKey,
          mimeType: 'application/pdf',
          sizeBytes: params.file.size,
          checksumSha256,
          visibility: 'private',
          status: 'queued',
        },
      });

      await recordAudit(
        {
          actorId: params.userId,
          courtId: courtId ?? undefined,
          action: 'LAWYER_DOCUMENT_UPLOADED',
          targetType: 'document',
          targetId: created.id,
          correlationId: params.correlationId,
          metadata: { caseId: params.caseId ?? null },
        },
        tx,
      );

      return created;
    });
  } catch (err) {
    await deletePrivateDocument(storageProvider, objectKey).catch(() => undefined);
    throw err;
  }

  await enqueueDocumentIngestion({
    documentId: doc.id,
    courtId: courtId ?? '',
    caseId: params.caseId ?? '',
    correlationId: params.correlationId,
  });

  return mapDocument(doc);
}

async function assertLawyerCanAccessDocument(userId: string, documentId: string) {
  const doc = await prisma.document.findFirst({
    where: { id: documentId, deletedAt: null },
  });
  if (!doc) {
    throw new NotFoundError('Document not found');
  }
  if (doc.ownerId === userId) {
    return doc;
  }
  if (doc.caseId && doc.visibility !== 'private') {
    await assertLawyerCaseGrant(userId, doc.caseId);
    return doc;
  }
  throw new ForbiddenError('You do not have access to this document');
}

export async function downloadLawyerDocument(
  userId: string,
  documentId: string,
): Promise<{ stream: Readable; filename: string; mimeType: string; sizeBytes: number }> {
  const doc = await assertLawyerCanAccessDocument(userId, documentId);
  const stream = await getPrivateDocumentStream(doc.storageProvider, doc.objectKey);
  const safeBase = doc.title.replace(/[^A-Za-z0-9._-]+/g, '_').slice(0, 80) || 'document';
  return {
    stream,
    filename: safeBase.endsWith('.pdf') ? safeBase : `${safeBase}.pdf`,
    mimeType: doc.mimeType,
    sizeBytes: doc.sizeBytes,
  };
}

export async function deleteLawyerDocument(
  userId: string,
  documentId: string,
  correlationId?: string,
): Promise<{ deleted: boolean }> {
  const doc = await prisma.document.findFirst({
    where: { id: documentId, deletedAt: null },
  });
  if (!doc) {
    throw new NotFoundError('Document not found');
  }
  if (doc.ownerId !== userId) {
    throw new ForbiddenError('You can only delete documents you uploaded');
  }

  await prisma.$transaction(async (tx) => {
    await tx.document.update({
      where: { id: documentId },
      data: { deletedAt: new Date() },
    });
    await recordAudit(
      {
        actorId: userId,
        courtId: doc.courtId ?? undefined,
        action: 'LAWYER_DOCUMENT_DELETED',
        targetType: 'document',
        targetId: documentId,
        correlationId,
      },
      tx,
    );
  });

  await deleteDocumentVectorsInAiService(documentId, correlationId).catch(() => undefined);
  await deletePrivateDocument(doc.storageProvider, doc.objectKey).catch(() => undefined);
  return { deleted: true };
}

async function resolveAllowedReadyDocuments(
  userId: string,
  opts: { caseId?: string; requestedIds?: string[] },
) {
  if (opts.caseId) {
    await assertLawyerCaseGrant(userId, opts.caseId);
  }

  const grantWhere = activeGrantFilter(userId);
  const docs = await prisma.document.findMany({
    where: {
      deletedAt: null,
      status: 'ready',
      ...(opts.caseId ? { caseId: opts.caseId } : {}),
      ...(opts.requestedIds && opts.requestedIds.length > 0 ? { id: { in: opts.requestedIds } } : {}),
      OR: [
        { ownerId: userId },
        {
          visibility: { in: ['case_shared', 'public'] },
          caseRecord: {
            court: { status: 'active' },
            accessGrants: { some: grantWhere },
          },
        },
      ],
    },
    select: { id: true, title: true },
  });

  return docs;
}

export async function askLawyerQuestion(params: {
  userId: string;
  question: string;
  caseId?: string;
  documentIds?: string[];
  correlationId?: string;
}): Promise<CaseAiQaResponseDTO> {
  const docs = await resolveAllowedReadyDocuments(params.userId, {
    caseId: params.caseId,
    requestedIds: params.documentIds,
  });
  if (docs.length === 0) {
    throw new BadRequestError('No indexed (ready) documents are available for your query.');
  }

  const allowedIds = docs.map((d) => d.id);
  const allowedSet = new Set(allowedIds);
  const titleMap: Record<string, string> = {};
  docs.forEach((d) => {
    titleMap[d.id] = d.title;
  });

  const aiRes = await ragQaInAiService({
    question: params.question,
    allowedDocumentIds: allowedIds,
    documentTitles: titleMap,
    correlationId: params.correlationId,
  });

  const citations: CitationDTO[] = aiRes.citations
    .filter((c) => c.document_id && allowedSet.has(c.document_id))
    .map((c) => ({
      sourceType: 'document',
      documentId: c.document_id ?? undefined,
      documentTitle: titleMap[c.document_id!] ?? c.document_title ?? undefined,
      pageNumber: c.page_number ?? undefined,
      snippet: c.snippet,
    }));

  await recordAudit({
    actorId: params.userId,
    action: 'LAWYER_AI_QA_QUERY',
    targetType: params.caseId ? 'case' : 'document',
    targetId: params.caseId ?? allowedIds[0]!,
    correlationId: params.correlationId,
    metadata: { documentCount: allowedIds.length, abstained: aiRes.abstained },
  });

  return {
    answer: aiRes.answer,
    abstained: aiRes.abstained,
    citations,
    model: aiRes.model,
    isAiGenerated: true,
    isDemoData: false,
  };
}

export async function summarizeLawyerDocument(params: {
  userId: string;
  documentId: string;
  correlationId?: string;
}): Promise<DocumentSummaryResponseDTO> {
  const doc = await assertLawyerCanAccessDocument(params.userId, params.documentId);
  if (doc.status !== 'ready') {
    throw new BadRequestError('Document must finish indexing (ready) before summarizing.');
  }

  const aiRes = await summarizeDocumentInAiService({
    documentId: doc.id,
    documentTitle: doc.title,
    correlationId: params.correlationId,
  });

  return {
    documentId: doc.id,
    documentTitle: doc.title,
    summary: aiRes.summary,
    keyPoints: aiRes.key_points,
    citations: aiRes.citations
      .filter((c) => c.document_id === doc.id)
      .map((c) => ({
        sourceType: 'document',
        documentId: doc.id,
        documentTitle: doc.title,
        pageNumber: c.page_number ?? undefined,
        snippet: c.snippet,
      })),
    model: aiRes.model,
    isAiGenerated: true,
  };
}

export async function extractLawyerDocument(params: {
  userId: string;
  documentId: string;
  correlationId?: string;
}): Promise<DocumentExtractResponseDTO> {
  const doc = await assertLawyerCanAccessDocument(params.userId, params.documentId);
  if (doc.status !== 'ready') {
    throw new BadRequestError('Document must finish indexing (ready) before extraction.');
  }

  const aiRes = await extractDocumentInAiService({
    documentId: doc.id,
    documentTitle: doc.title,
    correlationId: params.correlationId,
  });

  return {
    documentId: doc.id,
    documentTitle: doc.title,
    parties: aiRes.parties,
    keyDates: aiRes.key_dates,
    reliefSought: aiRes.relief_sought,
    keyClauses: aiRes.key_clauses,
    citations: aiRes.citations
      .filter((c) => c.document_id === doc.id)
      .map((c) => ({
        sourceType: 'document',
        documentId: doc.id,
        documentTitle: doc.title,
        pageNumber: c.page_number ?? undefined,
        snippet: c.snippet,
      })),
    model: aiRes.model,
    isAiGenerated: true,
  };
}

export async function compareLawyerDocuments(params: {
  userId: string;
  documentIds: string[];
  focusQuestion?: string;
  correlationId?: string;
}): Promise<CaseAiCompareResponseDTO> {
  const uniqueIds = Array.from(new Set(params.documentIds));
  const docs = await resolveAllowedReadyDocuments(params.userId, { requestedIds: uniqueIds });
  if (docs.length !== uniqueIds.length) {
    throw new ForbiddenError(
      'All selected documents must be indexed (ready) and accessible to your account.',
    );
  }

  const allowedSet = new Set(docs.map((d) => d.id));
  const titleMap: Record<string, string> = {};
  docs.forEach((d) => {
    titleMap[d.id] = d.title;
  });

  const aiRes = await compareDocumentsInAiService({
    documentIds: uniqueIds,
    documentTitles: titleMap,
    focusQuestion: params.focusQuestion,
    correlationId: params.correlationId,
  });

  return {
    comparisonSummary: aiRes.comparison_summary,
    agreements: aiRes.agreements,
    discrepancies: aiRes.discrepancies,
    citations: aiRes.citations
      .filter((c) => c.document_id && allowedSet.has(c.document_id))
      .map((c) => ({
        sourceType: 'document',
        documentId: c.document_id ?? undefined,
        documentTitle: titleMap[c.document_id!] ?? c.document_title ?? undefined,
        pageNumber: c.page_number ?? undefined,
        snippet: c.snippet,
      })),
    model: aiRes.model,
    isAiGenerated: true,
    isDemoData: false,
  };
}
