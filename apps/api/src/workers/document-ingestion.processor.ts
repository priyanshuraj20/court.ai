import type { Job } from 'bullmq';
import { prisma } from '../config/db.js';
import { logger } from '../config/logger.js';
import type { DocumentIngestionJobData } from '../config/queue.js';
import { emitDocumentStatus } from '../config/socket.js';
import { headPrivateDocument } from '../config/storage.js';

export async function processDocumentIngestionJob(
  job: Job<DocumentIngestionJobData>,
): Promise<void> {
  const { documentId, courtId, caseId, correlationId } = job.data;

  const existing = await prisma.document.findFirst({
    where: { id: documentId, courtId, deletedAt: null },
  });
  if (!existing) {
    logger.warn({ documentId, correlationId }, 'Document missing or deleted before ingestion');
    return;
  }

  const processingDoc = await prisma.document.update({
    where: { id: documentId },
    data: {
      status: 'processing',
      attemptCount: { increment: 1 },
      errorCategory: null,
      errorMessageSafe: null,
    },
  });

  emitDocumentStatus(courtId, {
    documentId: processingDoc.id,
    caseId: processingDoc.caseId,
    status: processingDoc.status,
    attemptCount: processingDoc.attemptCount,
    errorMessageSafe: null,
  });

  try {
    // Verify private storage object exists in the provider that stored it.
    // Future OCR / page chunking / Qdrant indexing hooks directly here without schema changes.
    const head = await headPrivateDocument(processingDoc.storageProvider, processingDoc.objectKey);
    if (!head.contentLength || head.contentLength <= 0) {
      throw new Error('Stored object is empty or unreadable');
    }

    const readyDoc = await prisma.$transaction(async (tx) => {
      const updated = await tx.document.update({
        where: { id: documentId },
        data: {
          status: 'ready',
          errorCategory: null,
          errorMessageSafe: null,
        },
      });

      if (caseId) {
        await tx.caseEvent.create({
          data: {
            caseId,
            eventType: 'DOCUMENT_READY',
            visibility: 'internal',
            detailsJson: {
              documentId: updated.id,
              title: updated.title,
              documentType: updated.documentType,
              attemptCount: updated.attemptCount,
            },
          },
        });
      }

      return updated;
    });

    emitDocumentStatus(courtId, {
      documentId: readyDoc.id,
      caseId: readyDoc.caseId,
      status: readyDoc.status,
      attemptCount: readyDoc.attemptCount,
      errorMessageSafe: null,
    });
  } catch (err) {
    const safeMsg = 'Document storage verification failed. Please retry processing.';
    logger.error({ err, documentId, correlationId }, 'Document ingestion failed');

    const failedDoc = await prisma.document.update({
      where: { id: documentId },
      data: {
        status: 'failed',
        errorCategory: 'STORAGE_VERIFICATION_ERROR',
        errorMessageSafe: safeMsg,
      },
    });

    emitDocumentStatus(courtId, {
      documentId: failedDoc.id,
      caseId: failedDoc.caseId,
      status: failedDoc.status,
      attemptCount: failedDoc.attemptCount,
      errorMessageSafe: safeMsg,
    });

    throw err;
  }
}
