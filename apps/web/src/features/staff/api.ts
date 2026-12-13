import type {
  ApiErrorResponse,
  ApiSuccessResponse,
  CaseAccessGrantDTO,
  CaseDTO,
  CaseDetailDTO,
  CaseStatus,
  CaseType,
  CreateCaseRequestDTO,
  CreateHearingRequestDTO,
  DocumentDTO,
  DocumentType,
  DocumentVisibility,
  GrantLawyerAccessRequestDTO,
  HearingDTO,
  HearingStatus,
  JudgeOptionDTO,
  LawyerProfileDTO,
  PaginationMeta,
  StaffDashboardDTO,
  UpdateCaseStatusRequestDTO,
  UpdateHearingRequestDTO,
} from '@court-ai/shared-types';
import { ApiClientError, apiRequest, fetchWithAuth } from '../../lib/api-client';

export async function fetchStaffDashboard(): Promise<StaffDashboardDTO> {
  const res = await apiRequest<StaffDashboardDTO>('/staff/dashboard');
  return res.data;
}

export async function fetchCourtJudges(): Promise<JudgeOptionDTO[]> {
  const res = await apiRequest<JudgeOptionDTO[]>('/staff/judges');
  return res.data;
}

export async function fetchCases(params: {
  page: number;
  pageSize: number;
  search?: string;
  caseType?: CaseType | '';
  status?: CaseStatus | '';
  fromDate?: string;
  toDate?: string;
}): Promise<{ data: CaseDTO[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams({
    page: String(params.page),
    pageSize: String(params.pageSize),
  });
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (params.caseType) qs.set('caseType', params.caseType);
  if (params.status) qs.set('status', params.status);
  if (params.fromDate) qs.set('fromDate', params.fromDate);
  if (params.toDate) qs.set('toDate', params.toDate);
  const res = await apiRequest<CaseDTO[]>(`/cases?${qs.toString()}`);
  return { data: res.data, meta: res.meta! };
}

export async function fetchCaseDetail(caseId: string): Promise<CaseDetailDTO> {
  const res = await apiRequest<CaseDetailDTO>(`/cases/${caseId}`);
  return res.data;
}

export async function createCase(
  payload: CreateCaseRequestDTO,
  idempotencyKey?: string,
): Promise<CaseDTO> {
  const res = await apiRequest<CaseDTO>('/cases', {
    method: 'POST',
    headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateCaseStatus(
  caseId: string,
  payload: UpdateCaseStatusRequestDTO,
): Promise<CaseDTO> {
  const res = await apiRequest<CaseDTO>(`/cases/${caseId}/status`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function assignCaseJudge(caseId: string, judgeId: string | null): Promise<CaseDTO> {
  const res = await apiRequest<CaseDTO>(`/cases/${caseId}/assign-judge`, {
    method: 'PATCH',
    body: JSON.stringify({ judgeId }),
  });
  return res.data;
}

export async function fetchHearings(params: {
  page: number;
  pageSize: number;
  bucket?: 'all' | 'today' | 'upcoming' | 'past';
  status?: HearingStatus | '';
  caseId?: string;
}): Promise<{ data: HearingDTO[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams({
    page: String(params.page),
    pageSize: String(params.pageSize),
  });
  if (params.bucket) qs.set('bucket', params.bucket);
  if (params.status) qs.set('status', params.status);
  if (params.caseId) qs.set('caseId', params.caseId);
  const res = await apiRequest<HearingDTO[]>(`/hearings?${qs.toString()}`);
  return { data: res.data, meta: res.meta! };
}

export async function createHearing(payload: CreateHearingRequestDTO): Promise<HearingDTO> {
  const res = await apiRequest<HearingDTO>('/hearings', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateHearing(
  hearingId: string,
  payload: UpdateHearingRequestDTO,
): Promise<HearingDTO> {
  const res = await apiRequest<HearingDTO>(`/hearings/${hearingId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function uploadCaseDocument(params: {
  caseId: string;
  title: string;
  documentType: DocumentType;
  visibility: DocumentVisibility;
  file: File;
}): Promise<DocumentDTO> {
  const formData = new FormData();
  formData.append('title', params.title);
  formData.append('documentType', params.documentType);
  formData.append('visibility', params.visibility);
  formData.append('file', params.file);

  const res = await fetchWithAuth(`/cases/${params.caseId}/documents`, {
    method: 'POST',
    skipJsonContentType: true,
    body: formData,
  });

  if (!res.ok) {
    const errBody = (await res.json().catch(() => null)) as ApiErrorResponse | null;
    throw new ApiClientError(
      res.status,
      errBody?.error?.code ?? 'UPLOAD_FAILED',
      errBody?.error?.message ?? 'Document upload failed',
      errBody?.error?.details,
      errBody?.error?.correlationId,
    );
  }

  const okBody = (await res.json()) as ApiSuccessResponse<DocumentDTO>;
  return okBody.data;
}

export async function retryDocumentIngestion(documentId: string): Promise<DocumentDTO> {
  const res = await apiRequest<DocumentDTO>(`/documents/${documentId}/retry`, {
    method: 'POST',
  });
  return res.data;
}

export async function downloadDocument(documentId: string, title: string): Promise<void> {
  const res = await fetchWithAuth(`/documents/${documentId}/download`, {
    method: 'GET',
    skipJsonContentType: true,
  });
  if (!res.ok) {
    const errBody = (await res.json().catch(() => null)) as ApiErrorResponse | null;
    throw new ApiClientError(
      res.status,
      errBody?.error?.code ?? 'DOWNLOAD_FAILED',
      errBody?.error?.message ?? 'Unable to download document',
    );
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${title.replace(/[^A-Za-z0-9._-]/g, '_')}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function fetchApprovedLawyers(): Promise<LawyerProfileDTO[]> {
  const res = await apiRequest<LawyerProfileDTO[]>('/staff/lawyers');
  return res.data;
}

export async function fetchCaseAccessGrants(caseId: string): Promise<CaseAccessGrantDTO[]> {
  const res = await apiRequest<CaseAccessGrantDTO[]>(`/cases/${caseId}/access-grants`);
  return res.data;
}

export async function grantCaseLawyerAccess(
  caseId: string,
  payload: GrantLawyerAccessRequestDTO,
): Promise<CaseAccessGrantDTO> {
  const res = await apiRequest<CaseAccessGrantDTO>(`/cases/${caseId}/access-grants`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function revokeCaseAccessGrant(
  caseId: string,
  grantId: string,
): Promise<CaseAccessGrantDTO> {
  const res = await apiRequest<CaseAccessGrantDTO>(`/cases/${caseId}/access-grants/${grantId}`, {
    method: 'DELETE',
  });
  return res.data;
}
