import type { Job } from 'bullmq';
import { prisma } from '../config/db.js';
import { logger } from '../config/logger.js';
import type { DocumentIngestionJobData } from '../config/queue.js';
import { emitDocumentStatus } from '../config/socket.js';
import { getPrivateDocumentStream, headPrivateDocument } from '../config/storage.js';
import {
  ingestDocumentInAiService,
  readableToBuffer,
} from '../modules/ai-gateway/ai-gateway.client.js';

export async function processDocumentIngestionJob(
  job: Job<DocumentIngestionJobData>,
): Promise<void> {
  const { documentId, courtId, caseId, correlationId } = job.data;

  const existing = await prisma.document.findFirst({
    where: { id: documentId, ...(courtId ? { courtId } : {}), deletedAt: null },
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
    const head = await headPrivateDocument(processingDoc.storageProvider, processingDoc.objectKey);
    if (!head.contentLength || head.contentLength <= 0) {
      throw new Error('Stored object is empty or unreadable');
    }

    const stream = await getPrivateDocumentStream(
      processingDoc.storageProvider,
      processingDoc.objectKey,
    );
    const pdfBuffer = await readableToBuffer(stream);

    const aiResult = await ingestDocumentInAiService({
      documentId: processingDoc.id,
      courtId: courtId || 'private',
      caseId: processingDoc.caseId ?? (caseId || 'private'),
      extractionVersion: processingDoc.extractionVersion,
      pdfBuffer,
      filename: `${processingDoc.id}.pdf`,
      correlationId,
    });

    const readyDoc = await prisma.$transaction(async (tx) => {
      await tx.documentPage.deleteMany({ where: { documentId } });
      await tx.documentChunk.deleteMany({ where: { documentId } });

      if (aiResult.pages.length > 0) {
        await tx.documentPage.createMany({
          data: aiResult.pages.map((p) => ({
            documentId,
            pageNumber: p.page_number,
            extractedText: p.extracted_text,
            extractionMethod: p.extraction_method,
            extractionStatus: 'ready',
            confidence: p.confidence,
          })),
        });
      }

      if (aiResult.chunks.length > 0) {
        await tx.documentChunk.createMany({
          data: aiResult.chunks.map((c) => ({
            documentId,
            pageNumber: c.page_number,
            chunkIndex: c.chunk_index,
            charStart: c.char_start,
            charEnd: c.char_end,
            content: c.content,
            vectorId: c.vector_id,
            extractionVersion: processingDoc.extractionVersion,
            embeddingModelVersion: aiResult.embedding_model,
          })),
        });
      }

      const updated = await tx.document.update({
        where: { id: documentId },
        data: {
          status: 'ready',
          pageCount: aiResult.page_count,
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
              pageCount: aiResult.page_count,
              chunkCount: aiResult.chunks.length,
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
    const safeMsg =
      err instanceof Error
        ? err.message.slice(0, 280)
        : 'Document ingestion failed. Please retry processing.';
    logger.error({ err, documentId, correlationId }, 'Document ingestion failed');

    const failedDoc = await prisma.document.update({
      where: { id: documentId },
      data: {
        status: 'failed',
        errorCategory: 'DOCUMENT_INGESTION_ERROR',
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
