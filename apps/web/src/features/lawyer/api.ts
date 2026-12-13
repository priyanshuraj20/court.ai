import type {
  ApiErrorResponse,
  ApiSuccessResponse,
  CaseAiCompareResponseDTO,
  CaseAiQaResponseDTO,
  CaseDTO,
  CaseDetailDTO,
  DocumentDTO,
  DocumentExtractResponseDTO,
  DocumentSummaryResponseDTO,
  DocumentType,
  LawyerDashboardDTO,
  LawyerProfileDTO,
  PaginationMeta,
} from '@court-ai/shared-types';
import { ApiClientError, apiRequest, fetchWithAuth } from '../../lib/api-client';

export async function fetchLawyerStatus(): Promise<LawyerProfileDTO> {
  const res = await apiRequest<LawyerProfileDTO>('/lawyer/status');
  return res.data;
}

export async function fetchLawyerDashboard(): Promise<LawyerDashboardDTO> {
  const res = await apiRequest<LawyerDashboardDTO>('/lawyer/dashboard');
  return res.data;
}

export async function fetchLawyerCases(params: {
  page: number;
  pageSize: number;
  search?: string;
}): Promise<{ data: CaseDTO[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams({
    page: String(params.page),
    pageSize: String(params.pageSize),
  });
  if (params.search?.trim()) qs.set('search', params.search.trim());
  const res = await apiRequest<CaseDTO[]>(`/lawyer/cases?${qs.toString()}`);
  return {
    data: res.data,
    meta: res.meta ?? { page: params.page, pageSize: params.pageSize, total: res.data.length, totalPages: 1 },
  };
}

export async function fetchLawyerCaseDetail(caseId: string): Promise<CaseDetailDTO> {
  const res = await apiRequest<CaseDetailDTO>(`/lawyer/cases/${caseId}`);
  return res.data;
}

export async function fetchLawyerDocuments(params: {
  page: number;
  pageSize: number;
  caseId?: string;
}): Promise<{ data: DocumentDTO[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams({
    page: String(params.page),
    pageSize: String(params.pageSize),
  });
  if (params.caseId) qs.set('caseId', params.caseId);
  const res = await apiRequest<DocumentDTO[]>(`/lawyer/documents?${qs.toString()}`);
  return {
    data: res.data,
    meta: res.meta ?? { page: params.page, pageSize: params.pageSize, total: res.data.length, totalPages: 1 },
  };
}

export async function uploadLawyerDocument(params: {
  title: string;
  documentType: DocumentType;
  caseId?: string;
  file: File;
}): Promise<DocumentDTO> {
  const form = new FormData();
  form.append('title', params.title);
  form.append('documentType', params.documentType);
  if (params.caseId) form.append('caseId', params.caseId);
  form.append('file', params.file);

  const res = await fetchWithAuth('/lawyer/documents', {
    method: 'POST',
    body: form,
    skipJsonContentType: true,
  });
  if (!res.ok) {
    const errBody = (await res.json().catch(() => null)) as ApiErrorResponse | null;
    throw new ApiClientError(
      res.status,
      errBody?.error?.code ?? 'UPLOAD_ERROR',
      errBody?.error?.message ?? 'Failed to upload PDF',
    );
  }
  const json = (await res.json()) as ApiSuccessResponse<DocumentDTO>;
  return json.data;
}

export async function downloadLawyerDocument(documentId: string, fallbackTitle: string): Promise<void> {
  const res = await fetchWithAuth(`/lawyer/documents/${documentId}/download`, {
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

export async function deleteLawyerDocument(documentId: string): Promise<void> {
  await apiRequest<{ deleted: boolean }>(`/lawyer/documents/${documentId}`, { method: 'DELETE' });
}

export async function askLawyerQuestion(payload: {
  question: string;
  caseId?: string;
  documentIds?: string[];
}): Promise<CaseAiQaResponseDTO> {
  const res = await apiRequest<CaseAiQaResponseDTO>('/lawyer/ai/qa', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function summarizeLawyerDocument(documentId: string): Promise<DocumentSummaryResponseDTO> {
  const res = await apiRequest<DocumentSummaryResponseDTO>('/lawyer/ai/summarize', {
    method: 'POST',
    body: JSON.stringify({ documentId }),
  });
  return res.data;
}

export async function extractLawyerDocument(documentId: string): Promise<DocumentExtractResponseDTO> {
  const res = await apiRequest<DocumentExtractResponseDTO>('/lawyer/ai/extract', {
    method: 'POST',
    body: JSON.stringify({ documentId }),
  });
  return res.data;
}

export async function compareLawyerDocuments(payload: {
  documentIds: string[];
  focusQuestion?: string;
}): Promise<CaseAiCompareResponseDTO> {
  const res = await apiRequest<CaseAiCompareResponseDTO>('/lawyer/ai/compare', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.data;
}
