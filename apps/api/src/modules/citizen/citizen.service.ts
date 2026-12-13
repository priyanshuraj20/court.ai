import type {
  CitizenConversationDTO,
  CitizenMessageDTO,
  CitizenOrderExplainResponseDTO,
  CitationDTO,
  DocumentDTO,
  LanguageCode,
  TrackedCaseDTO,
} from '@court-ai/shared-types';
import { createHash, randomUUID } from 'node:crypto';
import type { Readable } from 'node:stream';
import { prisma } from '../../config/db.js';
import { getEnv } from '../../config/env.js';
import { enqueueDocumentIngestion } from '../../config/queue.js';
import { getPrivateDocumentStream, putPrivateDocument } from '../../config/storage.js';
import {
  BadRequestError,
  NotFoundError,
} from '../../utils/errors.js';
import { validatePdfUpload } from '../documents/documents.validation.js';
import { recordAudit } from '../audit/audit.service.js';
import {
  citizenAssistantInAiService,
  explainOrderInAiService,
} from '../ai-gateway/ai-gateway.client.js';
import { getPublicCaseDetail, mapPublicCase } from '../public/public.service.js';
import type {
  CitizenAssistantInput,
  ExplainOrderInput,
  TrackCaseInput,
  UpdatePreferencesInput,
  UploadCitizenDocInput,
} from './citizen.schemas.js';

function mapDocument(doc: {
  id: string;
  caseId: string | null;
  courtId: string | null;
  ownerId: string;
  title: string;
  documentType: DocumentDTO['documentType'];
  mimeType: string;
  sizeBytes: number;
  checksumSha256: string;
  pageCount: number | null;
  visibility: DocumentDTO['visibility'];
  status: DocumentDTO['status'];
  extractionVersion: number;
  attemptCount: number;
  errorCategory: string | null;
  errorMessageSafe: string | null;
  isDemoData: boolean;
  createdAt: Date;
  updatedAt: Date;
}): DocumentDTO {
  return {
    id: doc.id,
    caseId: doc.caseId,
    courtId: doc.courtId,
    ownerId: doc.ownerId,
    title: doc.title,
    documentType: doc.documentType,
    mimeType: doc.mimeType,
    sizeBytes: doc.sizeBytes,
    checksumSha256: doc.checksumSha256,
    pageCount: doc.pageCount,
    visibility: doc.visibility,
    status: doc.status,
    extractionVersion: doc.extractionVersion,
    attemptCount: doc.attemptCount,
    errorCategory: doc.errorCategory,
    errorMessageSafe: doc.errorMessageSafe,
    isDemoData: doc.isDemoData,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

function mapAiCitations(
  items: Array<{
    source_type: 'document' | 'transcript';
    document_id?: string | null;
    document_title?: string | null;
    page_number?: number | null;
    transcript_id?: string | null;
    start_ms?: number | null;
    end_ms?: number | null;
    snippet: string;
  }>,
): CitationDTO[] {
  return items.map((c) => ({
    sourceType: c.source_type,
    documentId: c.document_id ?? undefined,
    documentTitle: c.document_title ?? undefined,
    pageNumber: c.page_number ?? undefined,
    transcriptId: c.transcript_id ?? undefined,
    startMs: c.start_ms ?? undefined,
    endMs: c.end_ms ?? undefined,
    snippet: c.snippet,
  }));
}

export async function listTrackedCases(userId: string): Promise<TrackedCaseDTO[]> {
  const now = new Date();
  const rows = await prisma.caseTracking.findMany({
    where: {
      citizenUserId: userId,
      caseRecord: { visibility: 'public', court: { status: 'active' } },
    },
    orderBy: { createdAt: 'desc' },
    include: {
      caseRecord: {
        include: {
          court: { select: { name: true, code: true } },
          hearings: {
            where: { visibility: 'public', status: 'scheduled', scheduledAt: { gte: now } },
            orderBy: { scheduledAt: 'asc' },
            take: 1,
            select: { scheduledAt: true },
          },
        },
      },
    },
  });

  return rows.map((r) => {
    const prefs = (r.notificationPreferencesJson ?? {}) as { inApp?: boolean; email?: boolean };
    return {
      id: r.id,
      caseId: r.caseId,
      notificationPreferences: {
        inApp: prefs.inApp !== false,
        email: prefs.email === true,
      },
      createdAt: r.createdAt.toISOString(),
      caseRecord: mapPublicCase(r.caseRecord),
    };
  });
}

export async function trackPublicCase(
  userId: string,
  input: TrackCaseInput,
  correlationId?: string,
): Promise<TrackedCaseDTO> {
  const caseRecord = await prisma.case.findFirst({
    where: { id: input.caseId, visibility: 'public', court: { status: 'active' } },
    select: { id: true, caseNumber: true },
  });
  if (!caseRecord) {
    throw new NotFoundError('Public case not found');
  }

  const prefs = { inApp: input.inApp, email: input.email };
  const row = await prisma.caseTracking.upsert({
    where: { caseId_citizenUserId: { caseId: input.caseId, citizenUserId: userId } },
    update: { notificationPreferencesJson: prefs },
    create: {
      caseId: input.caseId,
      citizenUserId: userId,
      notificationPreferencesJson: prefs,
    },
    include: {
      caseRecord: {
        include: {
          court: { select: { name: true, code: true } },
          hearings: {
            where: { visibility: 'public', status: 'scheduled', scheduledAt: { gte: new Date() } },
            orderBy: { scheduledAt: 'asc' },
            take: 1,
            select: { scheduledAt: true },
          },
        },
      },
    },
  });

  await recordAudit({
    actorId: userId,
    action: 'CITIZEN_CASE_TRACKED',
    targetType: 'case_tracking',
    targetId: row.id,
    correlationId,
    metadata: { caseId: input.caseId, caseNumber: caseRecord.caseNumber },
  });

  return {
    id: row.id,
    caseId: row.caseId,
    notificationPreferences: prefs,
    createdAt: row.createdAt.toISOString(),
    caseRecord: mapPublicCase(row.caseRecord),
  };
}

export async function untrackPublicCase(
  userId: string,
  caseId: string,
  correlationId?: string,
): Promise<void> {
  const existing = await prisma.caseTracking.findUnique({
    where: { caseId_citizenUserId: { caseId, citizenUserId: userId } },
  });
  if (!existing) {
    throw new NotFoundError('Tracked case not found');
  }
  await prisma.caseTracking.delete({
    where: { id: existing.id },
  });
  await recordAudit({
    actorId: userId,
    action: 'CITIZEN_CASE_UNTRACKED',
    targetType: 'case_tracking',
    targetId: existing.id,
    correlationId,
    metadata: { caseId },
  });
}

export async function updateCitizenPreferences(
  userId: string,
  input: UpdatePreferencesInput,
): Promise<{ preferredLanguage: LanguageCode }> {
  if (input.preferredLanguage) {
    await prisma.user.update({
      where: { id: userId },
      data: { preferredLanguage: input.preferredLanguage },
    });
  }

  if (input.caseId && (input.inApp !== undefined || input.email !== undefined)) {
    const existing = await prisma.caseTracking.findUnique({
      where: { caseId_citizenUserId: { caseId: input.caseId, citizenUserId: userId } },
    });
    if (!existing) {
      throw new NotFoundError('Tracked case not found');
    }
    const prev = (existing.notificationPreferencesJson ?? {}) as { inApp?: boolean; email?: boolean };
    await prisma.caseTracking.update({
      where: { id: existing.id },
      data: {
        notificationPreferencesJson: {
          inApp: input.inApp ?? prev.inApp !== false,
          email: input.email ?? prev.email === true,
        },
      },
    });
  }

  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { preferredLanguage: true },
  });
  return { preferredLanguage: user.preferredLanguage };
}

export async function listCitizenDocuments(userId: string): Promise<DocumentDTO[]> {
  const docs = await prisma.document.findMany({
    where: { ownerId: userId, caseId: null, deletedAt: null },
    orderBy: { createdAt: 'desc' },
  });
  return docs.map(mapDocument);
}

export async function uploadCitizenDocument(
  userId: string,
  file: Express.Multer.File,
  input: UploadCitizenDocInput,
  correlationId?: string,
): Promise<DocumentDTO> {
  const env = getEnv();
  const maxBytes = env.MAX_UPLOAD_MB * 1024 * 1024;
  validatePdfUpload({
    originalname: file.originalname,
    mimetype: file.mimetype,
    size: file.size,
    buffer: file.buffer,
    maxBytes,
  });

  const checksumSha256 = createHash('sha256').update(file.buffer).digest('hex');
  const objectKey = `citizens/${userId}/${randomUUID()}.pdf`;
  const { storageProvider } = await putPrivateDocument({
    key: objectKey,
    body: file.buffer,
    contentType: 'application/pdf',
    correlationId,
  });

  const doc = await prisma.document.create({
    data: {
      caseId: null,
      courtId: null,
      ownerId: userId,
      title: input.title.trim(),
      documentType: 'order',
      storageProvider,
      objectKey,
      mimeType: 'application/pdf',
      sizeBytes: file.size,
      checksumSha256,
      visibility: 'private',
      status: 'uploaded',
    },
  });

  await enqueueDocumentIngestion({
    documentId: doc.id,
    courtId: '',
    caseId: '',
    correlationId,
  });

  await recordAudit({
    actorId: userId,
    action: 'CITIZEN_DOCUMENT_UPLOADED',
    targetType: 'document',
    targetId: doc.id,
    correlationId,
    metadata: { title: doc.title, sizeBytes: doc.sizeBytes },
  });

  return mapDocument(doc);
}

export async function downloadCitizenDocument(
  userId: string,
  documentId: string,
): Promise<{ stream: Readable; filename: string; mimeType: string; sizeBytes: number }> {
  const doc = await prisma.document.findFirst({
    where: { id: documentId, ownerId: userId, caseId: null, deletedAt: null },
  });
  if (!doc) {
    throw new NotFoundError('Document not found');
  }
  const stream = await getPrivateDocumentStream(doc.storageProvider, doc.objectKey);
  const safeBase = doc.title.replace(/[^A-Za-z0-9._-]+/g, '_').slice(0, 80) || 'document';
  return {
    stream,
    filename: safeBase.endsWith('.pdf') ? safeBase : `${safeBase}.pdf`,
    mimeType: doc.mimeType,
    sizeBytes: doc.sizeBytes,
  };
}

export async function deleteCitizenDocument(userId: string, documentId: string): Promise<void> {
  const doc = await prisma.document.findFirst({
    where: { id: documentId, ownerId: userId, caseId: null, deletedAt: null },
  });
  if (!doc) {
    throw new NotFoundError('Document not found');
  }
  await prisma.document.update({
    where: { id: doc.id },
    data: { deletedAt: new Date() },
  });
}

export async function explainOrderForCitizen(
  userId: string,
  input: ExplainOrderInput,
  correlationId?: string,
): Promise<CitizenOrderExplainResponseDTO> {
  const doc = await prisma.document.findFirst({
    where: { id: input.documentId, ownerId: userId, caseId: null, deletedAt: null },
  });
  if (!doc) {
    throw new NotFoundError('Uploaded document not found');
  }
  if (doc.status !== 'ready') {
    throw new BadRequestError(
      'Document is still being indexed. Please wait until its status is ready.',
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { preferredLanguage: true },
  });
  const language: LanguageCode = input.language ?? user?.preferredLanguage ?? 'en';

  const result = await explainOrderInAiService({
    documentId: doc.id,
    documentTitle: doc.title,
    language,
    correlationId,
  });

  await recordAudit({
    actorId: userId,
    action: 'CITIZEN_ORDER_EXPLAINED',
    targetType: 'document',
    targetId: doc.id,
    correlationId,
    metadata: { language, model: result.model },
  });

  return {
    documentId: doc.id,
    documentTitle: doc.title,
    language: result.language,
    plainSummary: result.plain_summary,
    nextSteps: result.next_steps,
    importantDates: result.important_dates,
    citations: mapAiCitations(result.citations),
    disclaimer: result.disclaimer,
    model: result.model,
    isAiGenerated: true,
  };
}

export async function listCitizenConversations(userId: string): Promise<CitizenConversationDTO[]> {
  const rows = await prisma.citizenConversation.findMany({
    where: { userId, expiresAt: { gt: new Date() } },
    orderBy: { updatedAt: 'desc' },
    take: 20,
    include: {
      messages: { orderBy: { createdAt: 'asc' } },
    },
  });

  return rows.map((c) => ({
    id: c.id,
    caseId: c.caseId,
    documentId: c.documentId,
    expiresAt: c.expiresAt.toISOString(),
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
    messages: c.messages.map((m) => ({
      id: m.id,
      conversationId: m.conversationId,
      sender: m.sender,
      intent: m.intent,
      content: m.content,
      citations: (m.citationsJson as unknown as CitationDTO[]) ?? [],
      language: m.language,
      createdAt: m.createdAt.toISOString(),
    })),
  }));
}

export async function getCitizenConversation(
  userId: string,
  conversationId: string,
): Promise<CitizenConversationDTO> {
  const c = await prisma.citizenConversation.findFirst({
    where: { id: conversationId, userId },
    include: { messages: { orderBy: { createdAt: 'asc' } } },
  });
  if (!c) {
    throw new NotFoundError('Conversation not found');
  }
  return {
    id: c.id,
    caseId: c.caseId,
    documentId: c.documentId,
    expiresAt: c.expiresAt.toISOString(),
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
    messages: c.messages.map((m) => ({
      id: m.id,
      conversationId: m.conversationId,
      sender: m.sender,
      intent: m.intent,
      content: m.content,
      citations: (m.citationsJson as unknown as CitationDTO[]) ?? [],
      language: m.language,
      createdAt: m.createdAt.toISOString(),
    })),
  };
}

export async function sendCitizenAssistantMessage(
  userId: string,
  input: CitizenAssistantInput,
  correlationId?: string,
): Promise<{ conversationId: string; userMessage: CitizenMessageDTO; assistantMessage: CitizenMessageDTO }> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { preferredLanguage: true },
  });
  const language: LanguageCode = input.language ?? user?.preferredLanguage ?? 'en';

  let conversation = input.conversationId
    ? await prisma.citizenConversation.findFirst({
        where: { id: input.conversationId, userId },
      })
    : null;
  if (input.conversationId && !conversation) {
    throw new NotFoundError('Conversation not found');
  }

  const caseId = input.caseId ?? conversation?.caseId ?? undefined;
  const documentId = input.documentId ?? conversation?.documentId ?? undefined;

  let publicCaseContext: string | undefined;
  if (caseId) {
    const detail = await getPublicCaseDetail(caseId);
    publicCaseContext = [
      `Case Number: ${detail.caseNumber}`,
      `Title: ${detail.title}`,
      `Court: ${detail.courtName} (${detail.courtCode})`,
      `Status: ${detail.status}`,
      `Filing Date: ${detail.filingDate}`,
      detail.nextHearingAt ? `Next Hearing: ${detail.nextHearingAt}` : 'Next Hearing: Not scheduled',
      detail.timeline.length > 0
        ? `Recent Updates:\n${detail.timeline
            .slice(0, 5)
            .map((t) => `- ${t.eventTime.slice(0, 10)}: ${t.summary}`)
            .join('\n')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');
  }

  let documentTitle: string | undefined;
  if (documentId) {
    const doc = await prisma.document.findFirst({
      where: { id: documentId, ownerId: userId, caseId: null, deletedAt: null },
    });
    if (!doc) {
      throw new NotFoundError('Uploaded document not found');
    }
    if (doc.status !== 'ready') {
      throw new BadRequestError('Attached document is still being indexed.');
    }
    documentTitle = doc.title;
  }

  if (!conversation) {
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    conversation = await prisma.citizenConversation.create({
      data: {
        userId,
        caseId: caseId ?? null,
        documentId: documentId ?? null,
        expiresAt,
      },
    });
  }

  const aiResult = await citizenAssistantInAiService({
    message: input.message,
    language,
    publicCaseContext,
    documentId,
    documentTitle,
    correlationId,
  });

  const citations = mapAiCitations(aiResult.citations);

  const [userMessage, assistantMessage] = await prisma.$transaction(async (tx) => {
    const uMsg = await tx.citizenMessage.create({
      data: {
        conversationId: conversation!.id,
        sender: 'user',
        content: input.message,
        citationsJson: [],
        language,
      },
    });
    const aMsg = await tx.citizenMessage.create({
      data: {
        conversationId: conversation!.id,
        sender: 'assistant',
        intent: aiResult.intent,
        content: aiResult.answer,
        citationsJson: citations as unknown as object,
        language,
      },
    });
    await tx.citizenConversation.update({
      where: { id: conversation!.id },
      data: { updatedAt: new Date() },
    });
    return [uMsg, aMsg];
  });

  return {
    conversationId: conversation.id,
    userMessage: {
      id: userMessage.id,
      conversationId: userMessage.conversationId,
      sender: userMessage.sender,
      intent: userMessage.intent,
      content: userMessage.content,
      citations: [],
      language: userMessage.language,
      createdAt: userMessage.createdAt.toISOString(),
    },
    assistantMessage: {
      id: assistantMessage.id,
      conversationId: assistantMessage.conversationId,
      sender: assistantMessage.sender,
      intent: assistantMessage.intent,
      content: assistantMessage.content,
      citations,
      language: assistantMessage.language,
      createdAt: assistantMessage.createdAt.toISOString(),
    },
  };
}
