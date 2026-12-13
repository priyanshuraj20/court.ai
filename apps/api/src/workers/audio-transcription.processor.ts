import type { Job } from 'bullmq';
import { prisma } from '../config/db.js';
import { logger } from '../config/logger.js';
import type { AudioTranscriptionJobData } from '../config/queue.js';
import { emitTranscriptStatus } from '../config/socket.js';
import { getPrivateDocumentStream, headPrivateDocument } from '../config/storage.js';
import {
  readableToBuffer,
  transcribeAudioInAiService,
} from '../modules/ai-gateway/ai-gateway.client.js';

export async function processAudioTranscriptionJob(
  job: Job<AudioTranscriptionJobData>,
): Promise<void> {
  const { transcriptId, hearingId, courtId, caseId, language, correlationId } = job.data;

  const existing = await prisma.transcript.findFirst({
    where: { id: transcriptId, courtId, hearingId },
  });
  if (!existing) {
    logger.warn({ transcriptId, correlationId }, 'Transcript missing before audio transcription');
    return;
  }

  const processing = await prisma.transcript.update({
    where: { id: transcriptId },
    data: {
      status: 'processing',
      attemptCount: { increment: 1 },
      errorCategory: null,
      errorMessageSafe: null,
    },
  });

  emitTranscriptStatus(courtId, {
    transcriptId: processing.id,
    hearingId: processing.hearingId,
    status: processing.status,
    attemptCount: processing.attemptCount,
    errorMessageSafe: null,
  });

  try {
    const head = await headPrivateDocument(processing.storageProvider, processing.audioObjectKey);
    if (!head.contentLength || head.contentLength <= 0) {
      throw new Error('Stored audio file is empty or unreadable');
    }

    const stream = await getPrivateDocumentStream(
      processing.storageProvider,
      processing.audioObjectKey,
    );
    const audioBuffer = await readableToBuffer(stream);
    const ext = processing.audioObjectKey.split('.').pop() || 'mp3';

    const result = await transcribeAudioInAiService({
      audioBuffer,
      filename: `${processing.id}.${ext}`,
      mimeType: processing.audioMimeType,
      language,
      correlationId,
    });

    const updated = await prisma.$transaction(async (tx) => {
      await tx.transcriptSegment.deleteMany({ where: { transcriptId } });

      if (result.segments.length > 0) {
        await tx.transcriptSegment.createMany({
          data: result.segments.map((seg) => ({
            transcriptId,
            segmentIndex: seg.segment_index,
            startMs: seg.start_ms,
            endMs: seg.end_ms,
            speakerLabel: seg.speaker_label,
            speakerConfirmed: false,
            originalText: seg.text,
            confidence: seg.confidence,
            reviewStatus: 'draft',
          })),
        });
      }

      const nextTranscript = await tx.transcript.update({
        where: { id: transcriptId },
        data: {
          status: 'needs_review',
          reviewStatus: 'draft',
          provider: result.provider,
          model: result.model,
          language: result.language ?? language ?? null,
          durationMs: result.duration_ms,
          isDemoData: false,
          errorCategory: null,
          errorMessageSafe: null,
        },
      });

      await tx.caseEvent.create({
        data: {
          caseId,
          eventType: 'TRANSCRIPT_READY_FOR_REVIEW',
          visibility: 'internal',
          detailsJson: {
            hearingId,
            transcriptId,
            provider: result.provider,
            model: result.model,
            segmentCount: result.segments.length,
          },
        },
      });

      return nextTranscript;
    });

    emitTranscriptStatus(courtId, {
      transcriptId: updated.id,
      hearingId: updated.hearingId,
      status: updated.status,
      attemptCount: updated.attemptCount,
      errorMessageSafe: null,
    });
  } catch (err) {
    const safeMsg =
      err instanceof Error
        ? err.message.slice(0, 280)
        : 'Audio transcription failed. Please retry processing.';
    logger.error({ err, transcriptId, correlationId }, 'Audio transcription failed');

    const failed = await prisma.transcript.update({
      where: { id: transcriptId },
      data: {
        status: 'failed',
        errorCategory: 'AUDIO_TRANSCRIPTION_ERROR',
        errorMessageSafe: safeMsg,
      },
    });

    emitTranscriptStatus(courtId, {
      transcriptId: failed.id,
      hearingId: failed.hearingId,
      status: failed.status,
      attemptCount: failed.attemptCount,
      errorMessageSafe: safeMsg,
    });
    throw err;
  }
}
