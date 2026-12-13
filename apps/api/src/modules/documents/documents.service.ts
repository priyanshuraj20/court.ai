import type { DocumentDTO } from '@court-ai/shared-types';
import { createHash, randomUUID } from 'node:crypto';
import type { Readable } from 'node:stream';
import { prisma } from '../../config/db.js';
import { getEnv } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { enqueueDocumentIngestion } from '../../config/queue.js';
import { emitDocumentStatus } from '../../config/socket.js';
import {
  deletePrivateDocument,
  getPrivateDocumentStream,
  putPrivateDocument,
} from '../../config/storage.js';
import { BadRequestError, NotFoundError, ServiceUnavailableError } from '../../utils/errors.js';
import { recordAudit } from '../audit/audit.service.js';
import { mapDocument } from '../cases/cases.service.js';
import type { UploadDocumentInput } from './documents.schemas.js';
import { validatePdfUpload } from './documents.validation.js';

export async function uploadCaseDocument(params: {
  courtId: string;
  caseId: string;
  actorId: string;
  input: UploadDocumentInput;
  file: Express.Multer.File;
  correlationId?: string;
}): Promise<DocumentDTO> {
  const env = getEnv();
  const maxBytes = env.MAX_UPLOAD_MB * 1024 * 1024;

  validatePdfUpload({
    originalname: params.file.originalname,
    mimetype: params.file.mimetype,
    size: params.file.size,
    buffer: params.file.buffer,
    maxBytes,
  });

  const caseRecord = await prisma.case.findFirst({
    where: { id: params.caseId, courtId: params.courtId },
    select: { id: true },
  });
  if (!caseRecord) {
    throw new NotFoundError('Case not found in your court');
  }

  const objectKey = `courts/${params.courtId}/cases/${params.caseId}/${randomUUID()}.pdf`;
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
          caseId: params.caseId,
          courtId: params.courtId,
          ownerId: params.actorId,
          title: params.input.title,
          documentType: params.input.documentType,
          storageProvider,
          objectKey,
          mimeType: 'application/pdf',
          sizeBytes: params.file.size,
          checksumSha256,
          visibility: params.input.visibility,
          status: 'queued',
        },
      });

      await tx.caseEvent.create({
        data: {
          caseId: params.caseId,
          eventType: 'DOCUMENT_UPLOADED',
          actorId: params.actorId,
          visibility: params.input.visibility === 'public' ? 'public' : 'internal',
          detailsJson: {
            documentId: created.id,
            title: created.title,
            documentType: created.documentType,
            sizeBytes: created.sizeBytes,
          },
        },
      });

      await recordAudit(
        {
          actorId: params.actorId,
          courtId: params.courtId,
          action: 'DOCUMENT_UPLOADED',
          targetType: 'document',
          targetId: created.id,
          correlationId: params.correlationId,
          metadata: { caseId: params.caseId, documentType: created.documentType },
        },
        tx,
      );

      return created;
    });
  } catch (err) {
    // Best-effort cleanup so failed DB persistence never leaves orphan files in S3/MinIO
    await deletePrivateDocument(storageProvider, objectKey).catch((cleanupErr) => {
      logger.warn({ err: cleanupErr, objectKey, storageProvider }, 'Orphan document cleanup failed');
    });
    throw err;
  }

  try {
    await enqueueDocumentIngestion({
      documentId: doc.id,
      courtId: params.courtId,
      caseId: params.caseId,
      correlationId: params.correlationId,
    });
    emitDocumentStatus(params.courtId, {
      documentId: doc.id,
      caseId: doc.caseId,
      status: 'queued',
      attemptCount: doc.attemptCount,
      errorMessageSafe: null,
    });
  } catch (err) {
    logger.error({ err, documentId: doc.id, correlationId: params.correlationId }, 'Queue enqueue failed');
    const failed = await prisma.document.update({
      where: { id: doc.id },
      data: {
        status: 'failed',
        errorCategory: 'QUEUE_ENQUEUE_ERROR',
        errorMessageSafe: 'Background processing queue unavailable. Click Retry.',
      },
    });
    return mapDocument(failed);
  }

  return mapDocument(doc);
}

export async function listCaseDocuments(courtId: string, caseId: string): Promise<DocumentDTO[]> {
  const caseRecord = await prisma.case.findFirst({
    where: { id: caseId, courtId },
    select: { id: true },
  });
  if (!caseRecord) {
    throw new NotFoundError('Case not found in your court');
  }

  const rows = await prisma.document.findMany({
    where: { caseId, courtId, deletedAt: null },
    orderBy: { createdAt: 'desc' },
  });
  return rows.map(mapDocument);
}

export async function getDocumentStatus(courtId: string, documentId: string): Promise<DocumentDTO> {
  const doc = await prisma.document.findFirst({
    where: { id: documentId, courtId, deletedAt: null },
  });
  if (!doc) {
    throw new NotFoundError('Document not found in your court');
  }
  return mapDocument(doc);
}

export async function retryDocumentIngestion(
  courtId: string,
  documentId: string,
  actorId: string,
  correlationId?: string,
): Promise<DocumentDTO> {
  const existing = await prisma.document.findFirst({
    where: { id: documentId, courtId, deletedAt: null },
  });
  if (!existing) {
    throw new NotFoundError('Document not found in your court');
  }
  if (existing.status !== 'failed' && existing.status !== 'uploaded') {
    throw new BadRequestError(`Cannot retry document in "${existing.status}" state`);
  }

  const queued = await prisma.$transaction(async (tx) => {
    const updated = await tx.document.update({
      where: { id: documentId },
      data: {
        status: 'queued',
        errorCategory: null,
        errorMessageSafe: null,
      },
    });

    await recordAudit(
      {
        actorId,
        courtId,
        action: 'DOCUMENT_INGESTION_RETRIED',
        targetType: 'document',
        targetId: documentId,
        correlationId,
      },
      tx,
    );

    return updated;
  });

  try {
    await enqueueDocumentIngestion({
      documentId: queued.id,
      courtId,
      caseId: queued.caseId ?? '',
      correlationId,
    });

    emitDocumentStatus(courtId, {
      documentId: queued.id,
      caseId: queued.caseId,
      status: 'queued',
      attemptCount: queued.attemptCount,
      errorMessageSafe: null,
    });
  } catch (err) {
    logger.error({ err, documentId: queued.id, correlationId }, 'Retry queue enqueue failed');
    const failed = await prisma.document.update({
      where: { id: queued.id },
      data: {
        status: 'failed',
        errorCategory: 'QUEUE_ENQUEUE_ERROR',
        errorMessageSafe: 'Background processing queue unavailable. Click Retry.',
      },
    });
    return mapDocument(failed);
  }

  return mapDocument(queued);
}

export async function getAuthorizedDocumentDownload(
  courtId: string,
  documentId: string,
): Promise<{ title: string; mimeType: string; sizeBytes: number; stream: Readable }> {
  const doc = await prisma.document.findFirst({
    where: { id: documentId, courtId, deletedAt: null },
  });
  if (!doc) {
    throw new NotFoundError('Document not found in your court');
  }

  try {
    const stream = await getPrivateDocumentStream(doc.storageProvider, doc.objectKey);
    return {
      title: doc.title,
      mimeType: doc.mimeType,
      sizeBytes: doc.sizeBytes,
      stream,
    };
  } catch (err) {
    logger.error({ err, documentId }, 'Failed to stream document from private storage');
    throw new ServiceUnavailableError('Unable to retrieve document from storage');
  }
}
