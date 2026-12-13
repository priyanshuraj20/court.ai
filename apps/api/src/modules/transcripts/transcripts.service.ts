import type {
  CitationDTO,
  SummaryContentDTO,
  SummaryDTO,
  TranscriptDTO,
  TranscriptSegmentDTO,
} from '@court-ai/shared-types';
import { randomUUID } from 'node:crypto';
import type { Readable } from 'node:stream';
import { prisma } from '../../config/db.js';
import { getEnv } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { enqueueAudioTranscription } from '../../config/queue.js';
import { emitTranscriptStatus } from '../../config/socket.js';
import {
  deletePrivateDocument,
  getPrivateDocumentStream,
  putPrivateDocument,
} from '../../config/storage.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ServiceUnavailableError,
} from '../../utils/errors.js';
import { summarizeTranscriptInAiService } from '../ai-gateway/ai-gateway.client.js';
import { recordAudit } from '../audit/audit.service.js';
import { assertJudgeCanAccessCase, mapSummary, mapTranscript } from '../judge/judge.service.js';
import { validateAudioUpload } from './audio.validation.js';
import type {
  EditSegmentInput,
  GenerateTranscriptSummaryInput,
  ReviewSummaryInput,
  ReviewTranscriptInput,
} from './transcripts.schemas.js';

function mapSegment(row: {
  id: string;
  transcriptId: string;
  segmentIndex: number;
  startMs: number;
  endMs: number;
  speakerLabel: string;
  speakerConfirmed: boolean;
  originalText: string;
  editedText: string | null;
  confidence: number | null;
  reviewStatus: TranscriptSegmentDTO['reviewStatus'];
  editedBy: string | null;
  editedAt: Date | null;
}): TranscriptSegmentDTO {
  return {
    id: row.id,
    transcriptId: row.transcriptId,
    segmentIndex: row.segmentIndex,
    startMs: row.startMs,
    endMs: row.endMs,
    speakerLabel: row.speakerLabel,
    speakerConfirmed: row.speakerConfirmed,
    originalText: row.originalText,
    editedText: row.editedText,
    confidence: row.confidence,
    reviewStatus: row.reviewStatus,
    editedBy: row.editedBy,
    editedAt: row.editedAt ? row.editedAt.toISOString() : null,
  };
}

async function assertJudgeCanAccessHearing(courtId: string, judgeId: string, hearingId: string) {
  const hearing = await prisma.hearing.findFirst({
    where: { id: hearingId, courtId },
    include: {
      caseRecord: { select: { id: true, title: true } },
      transcript: true,
    },
  });
  if (!hearing) {
    throw new NotFoundError('Hearing not found in your court');
  }
  if (hearing.judgeId !== judgeId) {
    await assertJudgeCanAccessCase(courtId, judgeId, hearing.caseId);
  }
  return hearing;
}

export async function uploadHearingAudio(params: {
  courtId: string;
  judgeId: string;
  hearingId: string;
  file: Express.Multer.File;
  language?: 'en' | 'hi';
  correlationId?: string;
}): Promise<TranscriptDTO> {
  const env = getEnv();
  const maxBytes = env.MAX_AUDIO_UPLOAD_MB * 1024 * 1024;
  const { extension, normalizedMime } = validateAudioUpload({
    originalname: params.file.originalname,
    mimetype: params.file.mimetype,
    size: params.file.size,
    buffer: params.file.buffer,
    maxBytes,
  });

  const hearing = await assertJudgeCanAccessHearing(
    params.courtId,
    params.judgeId,
    params.hearingId,
  );

  if (hearing.transcript && ['queued', 'processing'].includes(hearing.transcript.status)) {
    throw new ConflictError('A transcription job is already in progress for this hearing.');
  }

  const objectKey = `courts/${params.courtId}/hearings/${params.hearingId}/${randomUUID()}${extension}`;
  const { storageProvider } = await putPrivateDocument({
    key: objectKey,
    body: params.file.buffer,
    contentType: normalizedMime,
    correlationId: params.correlationId,
  });

  const oldObjectKey = hearing.transcript?.audioObjectKey;
  const oldStorageProvider = hearing.transcript?.storageProvider;

  let transcript;
  try {
    transcript = await prisma.$transaction(async (tx) => {
      let saved;
      if (hearing.transcript) {
        await tx.transcriptSegment.deleteMany({ where: { transcriptId: hearing.transcript.id } });
        saved = await tx.transcript.update({
          where: { id: hearing.transcript.id },
          data: {
            storageProvider,
            audioObjectKey: objectKey,
            audioMimeType: normalizedMime,
            audioSizeBytes: params.file.size,
            status: 'queued',
            reviewStatus: 'draft',
            language: params.language ?? null,
            errorCategory: null,
            errorMessageSafe: null,
            reviewedBy: null,
            reviewedAt: null,
            approvedBy: null,
            approvedAt: null,
          },
        });
      } else {
        saved = await tx.transcript.create({
          data: {
            hearingId: params.hearingId,
            courtId: params.courtId,
            storageProvider,
            audioObjectKey: objectKey,
            audioMimeType: normalizedMime,
            audioSizeBytes: params.file.size,
            status: 'queued',
            reviewStatus: 'draft',
            language: params.language ?? null,
            createdBy: params.judgeId,
          },
        });
      }

      await tx.caseEvent.create({
        data: {
          caseId: hearing.caseId,
          actorId: params.judgeId,
          eventType: 'HEARING_AUDIO_UPLOADED',
          visibility: 'internal',
          detailsJson: {
            hearingId: params.hearingId,
            transcriptId: saved.id,
            audioSizeBytes: params.file.size,
          },
        },
      });

      await recordAudit(
        {
          actorId: params.judgeId,
          courtId: params.courtId,
          action: 'HEARING_AUDIO_UPLOADED',
          targetType: 'transcript',
          targetId: saved.id,
          correlationId: params.correlationId,
          metadata: { hearingId: params.hearingId, caseId: hearing.caseId },
        },
        tx,
      );

      return saved;
    });
  } catch (err) {
    await deletePrivateDocument(storageProvider, objectKey).catch(() => undefined);
    throw err;
  }

  if (oldObjectKey && oldStorageProvider) {
    await deletePrivateDocument(oldStorageProvider, oldObjectKey).catch(() => undefined);
  }

  try {
    const jobId = await enqueueAudioTranscription({
      transcriptId: transcript.id,
      hearingId: params.hearingId,
      courtId: params.courtId,
      caseId: hearing.caseId,
      language: params.language,
      correlationId: params.correlationId,
    });
    if (jobId) {
      await prisma.transcript.update({
        where: { id: transcript.id },
        data: { jobId },
      });
    }
  } catch (queueErr) {
    logger.error({ err: queueErr, transcriptId: transcript.id }, 'Failed to enqueue audio job');
    await prisma.transcript.update({
      where: { id: transcript.id },
      data: {
        status: 'failed',
        errorCategory: 'QUEUE_UNAVAILABLE',
        errorMessageSafe: 'Transcription queue is temporarily unavailable. Please retry.',
      },
    });
    throw new ServiceUnavailableError('Transcription queue is temporarily unavailable.');
  }

  emitTranscriptStatus(params.courtId, {
    transcriptId: transcript.id,
    hearingId: transcript.hearingId,
    status: transcript.status,
    attemptCount: transcript.attemptCount,
    errorMessageSafe: null,
  });

  return mapTranscript(transcript);
}

export async function streamHearingAudio(params: {
  courtId: string;
  judgeId: string;
  hearingId: string;
}): Promise<{ stream: Readable; mimeType: string; sizeBytes: number }> {
  const hearing = await assertJudgeCanAccessHearing(
    params.courtId,
    params.judgeId,
    params.hearingId,
  );
  if (!hearing.transcript) {
    throw new NotFoundError('No audio uploaded for this hearing yet');
  }
  const stream = await getPrivateDocumentStream(
    hearing.transcript.storageProvider,
    hearing.transcript.audioObjectKey,
  );
  return {
    stream,
    mimeType: hearing.transcript.audioMimeType,
    sizeBytes: hearing.transcript.audioSizeBytes,
  };
}

export async function retryTranscript(params: {
  courtId: string;
  judgeId: string;
  transcriptId: string;
  correlationId?: string;
}): Promise<TranscriptDTO> {
  const transcript = await prisma.transcript.findFirst({
    where: { id: params.transcriptId, courtId: params.courtId },
    include: { hearing: { select: { id: true, caseId: true, judgeId: true } } },
  });
  if (!transcript) {
    throw new NotFoundError('Transcript not found in your court');
  }
  if (transcript.hearing.judgeId !== params.judgeId) {
    await assertJudgeCanAccessCase(params.courtId, params.judgeId, transcript.hearing.caseId);
  }
  if (transcript.status !== 'failed') {
    throw new ConflictError('Only failed transcripts can be retried');
  }

  const updated = await prisma.transcript.update({
    where: { id: transcript.id },
    data: {
      status: 'queued',
      errorCategory: null,
      errorMessageSafe: null,
    },
  });

  await enqueueAudioTranscription({
    transcriptId: updated.id,
    hearingId: updated.hearingId,
    courtId: params.courtId,
    caseId: transcript.hearing.caseId,
    language: updated.language ?? undefined,
    correlationId: params.correlationId,
  });

  emitTranscriptStatus(params.courtId, {
    transcriptId: updated.id,
    hearingId: updated.hearingId,
    status: updated.status,
    attemptCount: updated.attemptCount,
    errorMessageSafe: null,
  });

  return mapTranscript(updated);
}

export async function getTranscriptWithSegments(
  courtId: string,
  judgeId: string,
  transcriptId: string,
): Promise<TranscriptDTO> {
  const transcript = await prisma.transcript.findFirst({
    where: { id: transcriptId, courtId },
    include: {
      hearing: { select: { caseId: true, judgeId: true } },
      segments: { orderBy: { segmentIndex: 'asc' } },
    },
  });
  if (!transcript) {
    throw new NotFoundError('Transcript not found in your court');
  }
  if (transcript.hearing.judgeId !== judgeId) {
    await assertJudgeCanAccessCase(courtId, judgeId, transcript.hearing.caseId);
  }
  return {
    ...mapTranscript(transcript),
    segments: transcript.segments.map(mapSegment),
  };
}

export async function editTranscriptSegment(params: {
  courtId: string;
  judgeId: string;
  transcriptId: string;
  segmentId: string;
  input: EditSegmentInput;
  correlationId?: string;
}): Promise<TranscriptSegmentDTO> {
  const segment = await prisma.transcriptSegment.findFirst({
    where: { id: params.segmentId, transcriptId: params.transcriptId },
    include: {
      transcript: {
        include: { hearing: { select: { caseId: true, judgeId: true } } },
      },
    },
  });

  if (!segment || segment.transcript.courtId !== params.courtId) {
    throw new NotFoundError('Transcript segment not found in your court');
  }
  if (segment.transcript.hearing.judgeId !== params.judgeId) {
    await assertJudgeCanAccessCase(
      params.courtId,
      params.judgeId,
      segment.transcript.hearing.caseId,
    );
  }

  const nextStatus =
    params.input.reviewStatus ??
    (params.input.editedText !== undefined ? 'edited' : segment.reviewStatus);

  const updated = await prisma.$transaction(async (tx) => {
    const saved = await tx.transcriptSegment.update({
      where: { id: segment.id },
      data: {
        ...(params.input.editedText !== undefined ? { editedText: params.input.editedText } : {}),
        ...(params.input.speakerLabel !== undefined
          ? { speakerLabel: params.input.speakerLabel }
          : {}),
        ...(params.input.speakerConfirmed !== undefined
          ? { speakerConfirmed: params.input.speakerConfirmed }
          : {}),
        reviewStatus: nextStatus,
        editedBy: params.judgeId,
        editedAt: new Date(),
      },
    });

    await recordAudit(
      {
        actorId: params.judgeId,
        courtId: params.courtId,
        action: 'TRANSCRIPT_SEGMENT_EDITED',
        targetType: 'transcript_segment',
        targetId: segment.id,
        correlationId: params.correlationId,
        metadata: {
          transcriptId: params.transcriptId,
          segmentIndex: segment.segmentIndex,
          reviewStatus: nextStatus,
        },
      },
      tx,
    );

    return saved;
  });

  return mapSegment(updated);
}

export async function reviewTranscript(params: {
  courtId: string;
  judgeId: string;
  transcriptId: string;
  input: ReviewTranscriptInput;
  correlationId?: string;
}): Promise<TranscriptDTO> {
  const transcript = await prisma.transcript.findFirst({
    where: { id: params.transcriptId, courtId: params.courtId },
    include: { hearing: { select: { id: true, caseId: true, judgeId: true } } },
  });
  if (!transcript) {
    throw new NotFoundError('Transcript not found in your court');
  }
  if (transcript.hearing.judgeId !== params.judgeId) {
    await assertJudgeCanAccessCase(params.courtId, params.judgeId, transcript.hearing.caseId);
  }
  if (!['ready', 'needs_review'].includes(transcript.status)) {
    throw new ConflictError('Transcript must finish processing before review.');
  }

  const now = new Date();
  const updated = await prisma.$transaction(async (tx) => {
    const saved = await tx.transcript.update({
      where: { id: transcript.id },
      data: {
        status: 'ready',
        reviewStatus: params.input.reviewStatus,
        ...(params.input.reviewStatus === 'reviewed'
          ? { reviewedBy: params.judgeId, reviewedAt: now }
          : {
              reviewedBy: transcript.reviewedBy ?? params.judgeId,
              reviewedAt: transcript.reviewedAt ?? now,
              approvedBy: params.judgeId,
              approvedAt: now,
            }),
      },
    });

    await tx.caseEvent.create({
      data: {
        caseId: transcript.hearing.caseId,
        actorId: params.judgeId,
        eventType:
          params.input.reviewStatus === 'approved'
            ? 'TRANSCRIPT_APPROVED'
            : 'TRANSCRIPT_REVIEWED',
        visibility: 'internal',
        detailsJson: {
          hearingId: transcript.hearing.id,
          transcriptId: transcript.id,
          notes: params.input.notes ?? null,
        },
      },
    });

    await recordAudit(
      {
        actorId: params.judgeId,
        courtId: params.courtId,
        action:
          params.input.reviewStatus === 'approved'
            ? 'TRANSCRIPT_APPROVED'
            : 'TRANSCRIPT_REVIEWED',
        targetType: 'transcript',
        targetId: transcript.id,
        correlationId: params.correlationId,
        metadata: { hearingId: transcript.hearing.id, caseId: transcript.hearing.caseId },
      },
      tx,
    );

    return saved;
  });

  return mapTranscript(updated);
}

export async function generateTranscriptSummary(params: {
  courtId: string;
  judgeId: string;
  transcriptId: string;
  input: GenerateTranscriptSummaryInput;
  correlationId?: string;
}): Promise<SummaryDTO> {
  const transcript = await prisma.transcript.findFirst({
    where: { id: params.transcriptId, courtId: params.courtId },
    include: {
      hearing: {
        select: {
          id: true,
          caseId: true,
          judgeId: true,
          caseRecord: { select: { title: true } },
        },
      },
      segments: { orderBy: { segmentIndex: 'asc' } },
    },
  });

  if (!transcript) {
    throw new NotFoundError('Transcript not found in your court');
  }
  if (transcript.hearing.judgeId !== params.judgeId) {
    await assertJudgeCanAccessCase(params.courtId, params.judgeId, transcript.hearing.caseId);
  }
  if (transcript.segments.length === 0) {
    throw new BadRequestError('Transcript has no segments to summarize yet.');
  }

  const aiSummary = await summarizeTranscriptInAiService({
    transcriptId: transcript.id,
    caseTitle: transcript.hearing.caseRecord.title,
    language: params.input.language,
    segments: transcript.segments.map((seg) => ({
      segment_id: seg.id,
      segment_index: seg.segmentIndex,
      start_ms: seg.startMs,
      end_ms: seg.endMs,
      speaker_label: seg.speakerLabel,
      text: seg.editedText ?? seg.originalText,
    })),
    correlationId: params.correlationId,
  });

  const contentJson: SummaryContentDTO = {
    keyIssues: aiSummary.key_issues,
    argumentsSummary: aiSummary.arguments_summary,
    directionsOrOrders: aiSummary.directions_or_orders,
    nextSteps: aiSummary.next_steps,
  };

  const validSegmentIds = new Set(transcript.segments.map((s) => s.id));
  const citations: CitationDTO[] = aiSummary.citations
    .filter((c) => !c.segment_id || validSegmentIds.has(c.segment_id))
    .map((c) => ({
      sourceType: 'transcript',
      transcriptId: transcript.id,
      segmentId: c.segment_id ?? undefined,
      startMs: c.start_ms ?? undefined,
      endMs: c.end_ms ?? undefined,
      snippet: c.snippet,
    }));

  const created = await prisma.$transaction(async (tx) => {
    const saved = await tx.summary.create({
      data: {
        sourceType: 'transcript',
        sourceId: transcript.id,
        caseId: transcript.hearing.caseId,
        courtId: params.courtId,
        createdBy: params.judgeId,
        audienceRole: 'judge',
        language: params.input.language,
        originalContentJson: contentJson as unknown as object,
        citationsJson: citations as unknown as object[],
        model: aiSummary.model,
        isAiGenerated: true,
        isDemoData: false,
        reviewStatus: 'draft',
      },
    });

    await recordAudit(
      {
        actorId: params.judgeId,
        courtId: params.courtId,
        action: 'TRANSCRIPT_SUMMARY_GENERATED',
        targetType: 'summary',
        targetId: saved.id,
        correlationId: params.correlationId,
        metadata: { transcriptId: transcript.id, model: aiSummary.model },
      },
      tx,
    );

    return saved;
  });

  return mapSummary(created);
}

export async function reviewSummary(params: {
  courtId: string;
  judgeId: string;
  summaryId: string;
  input: ReviewSummaryInput;
  correlationId?: string;
}): Promise<SummaryDTO> {
  const summary = await prisma.summary.findFirst({
    where: { id: params.summaryId, courtId: params.courtId },
  });
  if (!summary) {
    throw new NotFoundError('Summary not found in your court');
  }
  if (summary.caseId) {
    await assertJudgeCanAccessCase(params.courtId, params.judgeId, summary.caseId);
  } else if (summary.createdBy !== params.judgeId) {
    throw new ForbiddenError('You cannot review this summary');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const saved = await tx.summary.update({
      where: { id: summary.id },
      data: {
        reviewStatus: params.input.reviewStatus,
        ...(params.input.editedContent
          ? { editedContentJson: params.input.editedContent as unknown as object }
          : {}),
        reviewedBy: params.judgeId,
        reviewedAt: new Date(),
      },
    });

    await recordAudit(
      {
        actorId: params.judgeId,
        courtId: params.courtId,
        action: `SUMMARY_${params.input.reviewStatus.toUpperCase()}`,
        targetType: 'summary',
        targetId: saved.id,
        correlationId: params.correlationId,
        metadata: { caseId: saved.caseId },
      },
      tx,
    );

    return saved;
  });

  return mapSummary(updated);
}
