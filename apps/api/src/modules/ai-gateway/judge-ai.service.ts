import type {
  CaseAiCompareResponseDTO,
  CaseAiQaResponseDTO,
  CitationDTO,
} from '@court-ai/shared-types';
import { prisma } from '../../config/db.js';
import { BadRequestError } from '../../utils/errors.js';
import { recordAudit } from '../audit/audit.service.js';
import { assertJudgeCanAccessCase } from '../judge/judge.service.js';
import type { JudgeCompareInput, JudgeQaInput } from '../transcripts/transcripts.schemas.js';
import { compareDocumentsInAiService, ragQaInAiService } from './ai-gateway.client.js';

export async function askJudgeCaseQuestion(params: {
  courtId: string;
  judgeId: string;
  caseId: string;
  input: JudgeQaInput;
  correlationId?: string;
}): Promise<CaseAiQaResponseDTO> {
  await assertJudgeCanAccessCase(params.courtId, params.judgeId, params.caseId);

  const readyDocs = await prisma.document.findMany({
    where: {
      courtId: params.courtId,
      caseId: params.caseId,
      deletedAt: null,
      status: 'ready',
      ...(params.input.documentIds && params.input.documentIds.length > 0
        ? { id: { in: params.input.documentIds } }
        : {}),
    },
    select: { id: true, title: true },
  });

  if (readyDocs.length === 0) {
    throw new BadRequestError(
      'No indexed (ready) documents are available in this case for AI Q&A yet.',
    );
  }

  const allowedIds = readyDocs.map((d) => d.id);
  const allowedSet = new Set(allowedIds);
  const titleMap: Record<string, string> = {};
  for (const d of readyDocs) {
    titleMap[d.id] = d.title;
  }

  const aiRes = await ragQaInAiService({
    question: params.input.question,
    allowedDocumentIds: allowedIds,
    documentTitles: titleMap,
    correlationId: params.correlationId,
  });

  // AI-RAG-01: Mandatory PostgreSQL permission re-check on every returned citation
  const verifiedCitations: CitationDTO[] = aiRes.citations
    .filter((c) => c.document_id && allowedSet.has(c.document_id))
    .map((c) => ({
      sourceType: 'document',
      documentId: c.document_id ?? undefined,
      documentTitle: titleMap[c.document_id!] ?? c.document_title ?? undefined,
      pageNumber: c.page_number ?? undefined,
      snippet: c.snippet,
    }));

  await recordAudit({
    actorId: params.judgeId,
    courtId: params.courtId,
    action: 'JUDGE_AI_QA_QUERY',
    targetType: 'case',
    targetId: params.caseId,
    correlationId: params.correlationId,
    metadata: {
      documentCount: allowedIds.length,
      abstained: aiRes.abstained,
      citationCount: verifiedCitations.length,
    },
  });

  return {
    answer: aiRes.answer,
    abstained: aiRes.abstained,
    citations: verifiedCitations,
    model: aiRes.model,
    isAiGenerated: true,
    isDemoData: false,
  };
}

export async function compareJudgeCaseDocuments(params: {
  courtId: string;
  judgeId: string;
  caseId: string;
  input: JudgeCompareInput;
  correlationId?: string;
}): Promise<CaseAiCompareResponseDTO> {
  await assertJudgeCanAccessCase(params.courtId, params.judgeId, params.caseId);

  const uniqueDocIds = Array.from(new Set(params.input.documentIds));
  if (uniqueDocIds.length < 2 || uniqueDocIds.length > 5) {
    throw new BadRequestError('Select between 2 and 5 unique case documents to compare.');
  }

  const docs = await prisma.document.findMany({
    where: {
      id: { in: uniqueDocIds },
      courtId: params.courtId,
      caseId: params.caseId,
      deletedAt: null,
      status: 'ready',
    },
    select: { id: true, title: true },
  });

  if (docs.length !== uniqueDocIds.length) {
    throw new BadRequestError(
      'All selected documents must belong to this case and have completed indexing (ready).',
    );
  }

  const allowedSet = new Set(docs.map((d) => d.id));
  const titleMap: Record<string, string> = {};
  for (const d of docs) {
    titleMap[d.id] = d.title;
  }

  const aiRes = await compareDocumentsInAiService({
    documentIds: uniqueDocIds,
    documentTitles: titleMap,
    focusQuestion: params.input.focusQuestion,
    correlationId: params.correlationId,
  });

  const verifiedCitations: CitationDTO[] = aiRes.citations
    .filter((c) => c.document_id && allowedSet.has(c.document_id))
    .map((c) => ({
      sourceType: 'document',
      documentId: c.document_id ?? undefined,
      documentTitle: titleMap[c.document_id!] ?? c.document_title ?? undefined,
      pageNumber: c.page_number ?? undefined,
      snippet: c.snippet,
    }));

  await recordAudit({
    actorId: params.judgeId,
    courtId: params.courtId,
    action: 'JUDGE_AI_COMPARE',
    targetType: 'case',
    targetId: params.caseId,
    correlationId: params.correlationId,
    metadata: { documentCount: uniqueDocIds.length, citationCount: verifiedCitations.length },
  });

  return {
    comparisonSummary: aiRes.comparison_summary,
    agreements: aiRes.agreements,
    discrepancies: aiRes.discrepancies,
    citations: verifiedCitations,
    model: aiRes.model,
    isAiGenerated: true,
    isDemoData: false,
  };
}
