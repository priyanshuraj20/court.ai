import type {
  PaginationMeta,
  PublicCaseDTO,
  PublicCaseDetailDTO,
} from '@court-ai/shared-types';
import { apiRequest } from '../../lib/api-client';

export interface PublicCourtOption {
  id: string;
  name: string;
  code: string;
  location: string;
}

export async function listPublicCourts(): Promise<PublicCourtOption[]> {
  const res = await apiRequest<PublicCourtOption[]>('/public/courts', {
    skipAuthRefresh: true,
  });
  return res.data;
}

export async function searchPublicCases(params: {
  q?: string;
  courtId?: string;
  caseType?: string;
  status?: string;
  page?: number;
  limit?: number;
}): Promise<{ data: PublicCaseDTO[]; meta: PaginationMeta }> {
  const sp = new URLSearchParams();
  if (params.q) sp.set('q', params.q);
  if (params.courtId) sp.set('courtId', params.courtId);
  if (params.caseType) sp.set('caseType', params.caseType);
  if (params.status) sp.set('status', params.status);
  sp.set('page', String(params.page ?? 1));
  sp.set('limit', String(params.limit ?? 12));

  const res = await apiRequest<PublicCaseDTO[]>(`/public/cases?${sp.toString()}`, {
    skipAuthRefresh: true,
  });
  return {
    data: res.data,
    meta: res.meta ?? { page: 1, pageSize: 12, total: res.data.length, totalPages: 1 },
  };
}

export async function getPublicCaseDetail(id: string): Promise<PublicCaseDetailDTO> {
  const res = await apiRequest<PublicCaseDetailDTO>(`/public/cases/${id}`, {
    skipAuthRefresh: true,
  });
  return res.data;
}
