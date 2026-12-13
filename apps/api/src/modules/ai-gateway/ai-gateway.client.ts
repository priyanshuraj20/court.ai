import type { Readable } from 'node:stream';
import { getEnv } from '../../config/env.js';
import {
  BadGatewayError,
  BadRequestError,
  GatewayTimeoutError,
  RateLimitError,
  ServiceUnavailableError,
} from '../../utils/errors.js';

export interface AiExtractedPage {
  page_number: number;
  extracted_text: string;
  extraction_method: 'selectable' | 'ocr' | 'mixed';
  confidence: number | null;
}

export interface AiDocumentChunk {
  page_number: number;
  chunk_index: number;
  char_start: number;
  char_end: number;
  content: string;
  vector_id: string;
}

export interface AiDocumentIngestResult {
  page_count: number;
  pages: AiExtractedPage[];
  chunks: AiDocumentChunk[];
  embedding_model: string;
}

export interface AiAudioSegment {
  segment_index: number;
  start_ms: number;
  end_ms: number;
  speaker_label: string;
  text: string;
  confidence: number | null;
}

export interface AiAudioTranscribeResult {
  provider: string;
  model: string;
  language: string | null;
  duration_ms: number | null;
  segments: AiAudioSegment[];
}

export interface AiCitationOut {
  source_type: 'document' | 'transcript';
  document_id?: string | null;
  document_title?: string | null;
  page_number?: number | null;
  transcript_id?: string | null;
  segment_id?: string | null;
  start_ms?: number | null;
  end_ms?: number | null;
  snippet: string;
}

export interface AiRagQaResult {
  answer: string;
  abstained: boolean;
  citations: AiCitationOut[];
  model: string;
}

export interface AiCompareResult {
  comparison_summary: string;
  agreements: string[];
  discrepancies: string[];
  citations: AiCitationOut[];
  model: string;
}

export interface AiTranscriptSummaryResult {
  key_issues: string[];
  arguments_summary: string[];
  directions_or_orders: string[];
  next_steps: string[];
  citations: AiCitationOut[];
  model: string;
}

export interface AiDocumentSummaryResult {
  document_id: string;
  document_title: string;
  summary: string;
  key_points: string[];
  citations: AiCitationOut[];
  model: string;
}

export interface AiDocumentExtractResult {
  document_id: string;
  document_title: string;
  parties: string[];
  key_dates: string[];
  relief_sought: string[];
  key_clauses: string[];
  citations: AiCitationOut[];
  model: string;
}

export async function readableToBuffer(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array));
  }
  return Buffer.concat(chunks);
}

function getAiHeaders(correlationId?: string): Record<string, string> {
  const env = getEnv();
  if (!env.INTERNAL_SERVICE_TOKEN) {
    throw new ServiceUnavailableError('INTERNAL_SERVICE_TOKEN is not configured for AI service.');
  }
  return {
    'X-Internal-Service-Token': env.INTERNAL_SERVICE_TOKEN,
    ...(correlationId ? { 'X-Correlation-Id': correlationId } : {}),
  };
}

async function parseAiResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { detail?: string } | null;
    const rawMessage = body?.detail ?? `AI service returned HTTP ${res.status}`;
    const lower = rawMessage.toLowerCase();

    if (
      res.status === 429 ||
      lower.includes('quota') ||
      lower.includes('resource_exhausted') ||
      lower.includes('rate limit')
    ) {
      throw new RateLimitError(
        'AI service is temporarily unavailable due to provider limits. Please try again later.',
      );
    }

    if (res.status === 504 || lower.includes('timed out') || lower.includes('timeout')) {
      throw new GatewayTimeoutError('AI request timed out. Please try again.');
    }

    if (res.status === 502) {
      throw new BadGatewayError(
        'AI provider returned an invalid or unavailable response. Please try again later.',
      );
    }

    if (res.status >= 400 && res.status < 500) {
      throw new BadRequestError(rawMessage);
    }

    throw new ServiceUnavailableError(rawMessage);
  }
  return (await res.json()) as T;
}

export async function callAiFetch(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (err) {
    if (err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
      throw new GatewayTimeoutError('AI service timed out. Please try again.');
    }
    throw new ServiceUnavailableError(
      err instanceof Error ? `AI service unreachable: ${err.message}` : 'AI service unreachable',
    );
  }
}

export async function ingestDocumentInAiService(params: {
  documentId: string;
  courtId: string;
  caseId: string;
  extractionVersion: number;
  pdfBuffer: Buffer;
  filename: string;
  correlationId?: string;
}): Promise<AiDocumentIngestResult> {
  const env = getEnv();
  const form = new FormData();
  form.append('document_id', params.documentId);
  form.append('court_id', params.courtId);
  form.append('case_id', params.caseId);
  form.append('extraction_version', String(params.extractionVersion));
  form.append(
    'file',
    new Blob([new Uint8Array(params.pdfBuffer)], { type: 'application/pdf' }),
    params.filename,
  );

  let res: Response;
  try {
    res = await fetch(`${env.AI_SERVICE_URL}/internal/documents/ingest`, {
      method: 'POST',
      headers: getAiHeaders(params.correlationId),
      body: form,
      signal: AbortSignal.timeout(120_000),
    });
  } catch (err) {
    throw new ServiceUnavailableError(
      err instanceof Error ? `AI service unreachable: ${err.message}` : 'AI service unreachable',
    );
  }
  return parseAiResponse<AiDocumentIngestResult>(res);
}

export async function deleteDocumentVectorsInAiService(
  documentId: string,
  correlationId?: string,
): Promise<void> {
  const env = getEnv();
  const res = await fetch(`${env.AI_SERVICE_URL}/internal/documents/${documentId}/vectors`, {
    method: 'DELETE',
    headers: getAiHeaders(correlationId),
    signal: AbortSignal.timeout(30_000),
  });
  await parseAiResponse<{ deleted: boolean }>(res);
}

export async function transcribeAudioInAiService(params: {
  audioBuffer: Buffer;
  filename: string;
  mimeType: string;
  language?: string;
  correlationId?: string;
}): Promise<AiAudioTranscribeResult> {
  const env = getEnv();
  const form = new FormData();
  if (params.language) {
    form.append('language', params.language);
  }
  form.append(
    'file',
    new Blob([new Uint8Array(params.audioBuffer)], { type: params.mimeType }),
    params.filename,
  );

  let res: Response;
  try {
    res = await fetch(`${env.AI_SERVICE_URL}/internal/audio/transcribe`, {
      method: 'POST',
      headers: getAiHeaders(params.correlationId),
      body: form,
      signal: AbortSignal.timeout(180_000),
    });
  } catch (err) {
    throw new ServiceUnavailableError(
      err instanceof Error ? `AI service unreachable: ${err.message}` : 'AI service unreachable',
    );
  }
  return parseAiResponse<AiAudioTranscribeResult>(res);
}

export async function ragQaInAiService(params: {
  question: string;
  allowedDocumentIds: string[];
  documentTitles: Record<string, string>;
  correlationId?: string;
}): Promise<AiRagQaResult> {
  const env = getEnv();
  let res: Response;
  try {
    res = await fetch(`${env.AI_SERVICE_URL}/internal/rag/qa`, {
      method: 'POST',
      headers: {
        ...getAiHeaders(params.correlationId),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        question: params.question,
        allowed_document_ids: params.allowedDocumentIds,
        document_titles: params.documentTitles,
      }),
      signal: AbortSignal.timeout(60_000),
    });
  } catch (err) {
    throw new ServiceUnavailableError(
      err instanceof Error ? `AI service unreachable: ${err.message}` : 'AI service unreachable',
    );
  }
  return parseAiResponse<AiRagQaResult>(res);
}

export async function compareDocumentsInAiService(params: {
  documentIds: string[];
  documentTitles: Record<string, string>;
  focusQuestion?: string;
  correlationId?: string;
}): Promise<AiCompareResult> {
  const env = getEnv();
  let res: Response;
  try {
    res = await fetch(`${env.AI_SERVICE_URL}/internal/workflows/compare`, {
      method: 'POST',
      headers: {
        ...getAiHeaders(params.correlationId),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        document_ids: params.documentIds,
        document_titles: params.documentTitles,
        focus_question: params.focusQuestion,
      }),
      signal: AbortSignal.timeout(90_000),
    });
  } catch (err) {
    throw new ServiceUnavailableError(
      err instanceof Error ? `AI service unreachable: ${err.message}` : 'AI service unreachable',
    );
  }
  return parseAiResponse<AiCompareResult>(res);
}

export async function summarizeTranscriptInAiService(params: {
  transcriptId: string;
  caseTitle: string;
  language: 'en' | 'hi';
  segments: Array<{
    segment_id: string;
    segment_index: number;
    start_ms: number;
    end_ms: number;
    speaker_label: string;
    text: string;
  }>;
  correlationId?: string;
}): Promise<AiTranscriptSummaryResult> {
  const env = getEnv();
  let res: Response;
  try {
    res = await fetch(`${env.AI_SERVICE_URL}/internal/summaries/transcript`, {
      method: 'POST',
      headers: {
        ...getAiHeaders(params.correlationId),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        transcript_id: params.transcriptId,
        case_title: params.caseTitle,
        language: params.language,
        segments: params.segments,
      }),
      signal: AbortSignal.timeout(60_000),
    });
  } catch (err) {
    throw new ServiceUnavailableError(
      err instanceof Error ? `AI service unreachable: ${err.message}` : 'AI service unreachable',
    );
  }
  return parseAiResponse<AiTranscriptSummaryResult>(res);
}

export async function summarizeDocumentInAiService(params: {
  documentId: string;
  documentTitle: string;
  correlationId?: string;
}): Promise<AiDocumentSummaryResult> {
  const env = getEnv();
  let res: Response;
  try {
    res = await fetch(`${env.AI_SERVICE_URL}/internal/summaries/document`, {
      method: 'POST',
      headers: {
        ...getAiHeaders(params.correlationId),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        document_id: params.documentId,
        document_title: params.documentTitle,
      }),
      signal: AbortSignal.timeout(60_000),
    });
  } catch (err) {
    throw new ServiceUnavailableError(
      err instanceof Error ? `AI service unreachable: ${err.message}` : 'AI service unreachable',
    );
  }
  return parseAiResponse<AiDocumentSummaryResult>(res);
}

export async function extractDocumentInAiService(params: {
  documentId: string;
  documentTitle: string;
  correlationId?: string;
}): Promise<AiDocumentExtractResult> {
  const env = getEnv();
  let res: Response;
  try {
    res = await fetch(`${env.AI_SERVICE_URL}/internal/documents/extract`, {
      method: 'POST',
      headers: {
        ...getAiHeaders(params.correlationId),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        document_id: params.documentId,
        document_title: params.documentTitle,
      }),
      signal: AbortSignal.timeout(60_000),
    });
  } catch (err) {
    throw new ServiceUnavailableError(
      err instanceof Error ? `AI service unreachable: ${err.message}` : 'AI service unreachable',
    );
  }
  return parseAiResponse<AiDocumentExtractResult>(res);
}

export interface AiCitizenExplainOrderResult {
  document_id: string;
  document_title: string;
  language: 'en' | 'hi';
  plain_summary: string;
  next_steps: string[];
  important_dates: string[];
  citations: AiRagQaResult['citations'];
  disclaimer: string;
  model: string;
}

export interface AiCitizenAssistantResult {
  intent: string;
  answer: string;
  citations: AiRagQaResult['citations'];
  model: string;
}

export async function explainOrderInAiService(params: {
  documentId: string;
  documentTitle: string;
  language: 'en' | 'hi';
  correlationId?: string;
}): Promise<AiCitizenExplainOrderResult> {
  const env = getEnv();
  let res: Response;
  try {
    res = await fetch(`${env.AI_SERVICE_URL}/internal/citizen/explain-order`, {
      method: 'POST',
      headers: {
        ...getAiHeaders(params.correlationId),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        document_id: params.documentId,
        document_title: params.documentTitle,
        language: params.language,
      }),
      signal: AbortSignal.timeout(60_000),
    });
  } catch (err) {
    throw new ServiceUnavailableError(
      err instanceof Error ? `AI service unreachable: ${err.message}` : 'AI service unreachable',
    );
  }
  return parseAiResponse<AiCitizenExplainOrderResult>(res);
}

export async function citizenAssistantInAiService(params: {
  message: string;
  language: 'en' | 'hi';
  publicCaseContext?: string;
  documentId?: string;
  documentTitle?: string;
  correlationId?: string;
}): Promise<AiCitizenAssistantResult> {
  const env = getEnv();
  let res: Response;
  try {
    res = await fetch(`${env.AI_SERVICE_URL}/internal/citizen/assistant`, {
      method: 'POST',
      headers: {
        ...getAiHeaders(params.correlationId),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: params.message,
        language: params.language,
        public_case_context: params.publicCaseContext ?? null,
        document_id: params.documentId ?? null,
        document_title: params.documentTitle ?? null,
      }),
      signal: AbortSignal.timeout(60_000),
    });
  } catch (err) {
    throw new ServiceUnavailableError(
      err instanceof Error ? `AI service unreachable: ${err.message}` : 'AI service unreachable',
    );
  }
  return parseAiResponse<AiCitizenAssistantResult>(res);
}
