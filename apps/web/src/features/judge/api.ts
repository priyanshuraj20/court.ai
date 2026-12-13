import type {
  ApiErrorResponse,
  ApiSuccessResponse,
  CaseAiCompareResponseDTO,
  CaseAiQaResponseDTO,
  CaseDTO,
  CaseDetailDTO,
  CaseStatus,
  CaseType,
  HearingDTO,
  HearingStatus,
  JudgeDashboardDTO,
  JudgeHearingDetailDTO,
  PaginationMeta,
  SummaryContentDTO,
  SummaryDTO,
  SummaryReviewStatus,
  TranscriptDTO,
  TranscriptSegmentDTO,
} from '@court-ai/shared-types';
import { ApiClientError, apiRequest, fetchWithAuth } from '../../lib/api-client';

export async function fetchJudgeDashboard(): Promise<JudgeDashboardDTO> {
  const res = await apiRequest<JudgeDashboardDTO>('/judge/dashboard');
  return res.data;
}

export async function fetchJudgeCases(params: {
  page: number;
  pageSize: number;
  search?: string;
  caseType?: CaseType | '';
  status?: CaseStatus | '';
}): Promise<{ data: CaseDTO[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams({
    page: String(params.page),
    pageSize: String(params.pageSize),
  });
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (params.caseType) qs.set('caseType', params.caseType);
  if (params.status) qs.set('status', params.status);

  const res = await apiRequest<CaseDTO[]>(`/judge/cases?${qs.toString()}`);
  return {
    data: res.data,
    meta: res.meta ?? {
      page: params.page,
      pageSize: params.pageSize,
      total: res.data.length,
      totalPages: 1,
    },
  };
}

export async function fetchJudgeCaseDetail(caseId: string): Promise<CaseDetailDTO> {
  const res = await apiRequest<CaseDetailDTO>(`/judge/cases/${caseId}`);
  return res.data;
}

export async function downloadJudgeDocument(documentId: string, fallbackTitle: string): Promise<void> {
  const res = await fetchWithAuth(`/judge/documents/${documentId}/download`, {
    method: 'GET',
    skipJsonContentType: true,
  });
  if (!res.ok) {
    const errBody = (await res.json().catch(() => null)) as ApiErrorResponse | null;
    throw new ApiClientError(
      res.status,
      errBody?.error?.code ?? 'DOWNLOAD_ERROR',
      errBody?.error?.message ?? 'Unable to download document',
    );
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fallbackTitle.endsWith('.pdf') ? fallbackTitle : `${fallbackTitle}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function fetchJudgeHearings(params: {
  page: number;
  pageSize: number;
  status?: HearingStatus | '';
  scope?: 'all' | 'today' | 'upcoming' | 'past';
}): Promise<{ data: HearingDTO[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams({
    page: String(params.page),
    pageSize: String(params.pageSize),
    scope: params.scope ?? 'all',
  });
  if (params.status) qs.set('status', params.status);

  const res = await apiRequest<HearingDTO[]>(`/judge/hearings?${qs.toString()}`);
  return {
    data: res.data,
    meta: res.meta ?? {
      page: params.page,
      pageSize: params.pageSize,
      total: res.data.length,
      totalPages: 1,
    },
  };
}

export async function fetchJudgeHearingDetail(hearingId: string): Promise<JudgeHearingDetailDTO> {
  const res = await apiRequest<JudgeHearingDetailDTO>(`/judge/hearings/${hearingId}`);
  return res.data;
}

export async function uploadHearingAudio(params: {
  hearingId: string;
  file: File;
  language?: 'en' | 'hi';
}): Promise<TranscriptDTO> {
  const form = new FormData();
  form.append('file', params.file);
  if (params.language) form.append('language', params.language);

  const res = await fetchWithAuth(`/judge/hearings/${params.hearingId}/audio`, {
    method: 'POST',
    body: form,
    skipJsonContentType: true,
  });
  if (!res.ok) {
    const errBody = (await res.json().catch(() => null)) as ApiErrorResponse | null;
    throw new ApiClientError(
      res.status,
      errBody?.error?.code ?? 'UPLOAD_ERROR',
      errBody?.error?.message ?? 'Failed to upload hearing audio',
      errBody?.error?.details,
    );
  }
  const json = (await res.json()) as ApiSuccessResponse<TranscriptDTO>;
  return json.data;
}

export async function fetchHearingAudioBlobUrl(hearingId: string): Promise<string> {
  const res = await fetchWithAuth(`/judge/hearings/${hearingId}/audio-stream`, {
    method: 'GET',
    skipJsonContentType: true,
  });
  if (!res.ok) {
    throw new ApiClientError(res.status, 'AUDIO_STREAM_ERROR', 'Unable to load audio stream');
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export async function fetchTranscript(transcriptId: string): Promise<TranscriptDTO> {
  const res = await apiRequest<TranscriptDTO>(`/judge/transcripts/${transcriptId}`);
  return res.data;
}

export async function retryTranscript(transcriptId: string): Promise<TranscriptDTO> {
  const res = await apiRequest<TranscriptDTO>(`/judge/transcripts/${transcriptId}/retry`, {
    method: 'POST',
  });
  return res.data;
}

export async function editTranscriptSegment(
  transcriptId: string,
  segmentId: string,
  payload: {
    editedText?: string;
    speakerLabel?: string;
    speakerConfirmed?: boolean;
    reviewStatus?: 'draft' | 'edited' | 'confirmed';
  },
): Promise<TranscriptSegmentDTO> {
  const res = await apiRequest<TranscriptSegmentDTO>(
    `/judge/transcripts/${transcriptId}/segments/${segmentId}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
  );
  return res.data;
}

export async function reviewTranscript(
  transcriptId: string,
  payload: { reviewStatus: 'reviewed' | 'approved'; notes?: string },
): Promise<TranscriptDTO> {
  const res = await apiRequest<TranscriptDTO>(`/judge/transcripts/${transcriptId}/review`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function generateTranscriptSummary(
  transcriptId: string,
  language: 'en' | 'hi' = 'en',
): Promise<SummaryDTO> {
  const res = await apiRequest<SummaryDTO>(`/judge/transcripts/${transcriptId}/summary`, {
    method: 'POST',
    body: JSON.stringify({ language }),
  });
  return res.data;
}

export async function reviewSummary(
  summaryId: string,
  payload: { reviewStatus: Exclude<SummaryReviewStatus, 'draft'>; editedContent?: SummaryContentDTO },
): Promise<SummaryDTO> {
  const res = await apiRequest<SummaryDTO>(`/judge/summaries/${summaryId}/review`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function askJudgeCaseQuestion(
  caseId: string,
  payload: { question: string; documentIds?: string[] },
): Promise<CaseAiQaResponseDTO> {
  const res = await apiRequest<CaseAiQaResponseDTO>(`/judge/cases/${caseId}/ai/qa`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function compareJudgeCaseDocuments(
  caseId: string,
  payload: { documentIds: string[]; focusQuestion?: string },
): Promise<CaseAiCompareResponseDTO> {
  const res = await apiRequest<CaseAiCompareResponseDTO>(`/judge/cases/${caseId}/ai/compare`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.data;
}
