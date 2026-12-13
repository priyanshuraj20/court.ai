import type {
  AuditLogDTO,
  CourtDTO,
  CourtInvitationDTO,
  CreateCourtRequestDTO,
  CreateInvitationRequestDTO,
  CreateInvitationResponseDTO,
  LawyerProfileDTO,
  LawyerVerificationStatus,
  PaginationMeta,
  SuperAdminDashboardDTO,
  UpdateCourtRequestDTO,
  VerifyLawyerRequestDTO,
} from '@court-ai/shared-types';
import { apiRequest } from '../../lib/api-client';

export async function fetchSuperAdminDashboard(): Promise<SuperAdminDashboardDTO> {
  const res = await apiRequest<SuperAdminDashboardDTO>('/admin/dashboard');
  return res.data;
}

export async function fetchCourts(params: {
  page: number;
  pageSize: number;
  search?: string;
  status?: 'active' | 'inactive' | '';
}): Promise<{ data: CourtDTO[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams({
    page: String(params.page),
    pageSize: String(params.pageSize),
  });
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (params.status) qs.set('status', params.status);

  const res = await apiRequest<CourtDTO[]>(`/admin/courts?${qs.toString()}`);
  return { data: res.data, meta: res.meta! };
}

export async function createCourt(payload: CreateCourtRequestDTO): Promise<CourtDTO> {
  const res = await apiRequest<CourtDTO>('/admin/courts', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateCourt(id: string, payload: UpdateCourtRequestDTO): Promise<CourtDTO> {
  const res = await apiRequest<CourtDTO>(`/admin/courts/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function deactivateCourt(id: string): Promise<CourtDTO> {
  const res = await apiRequest<CourtDTO>(`/admin/courts/${id}/deactivate`, {
    method: 'POST',
  });
  return res.data;
}

export async function activateCourt(id: string): Promise<CourtDTO> {
  const res = await apiRequest<CourtDTO>(`/admin/courts/${id}/activate`, {
    method: 'POST',
  });
  return res.data;
}

export async function fetchInvitations(params: {
  page: number;
  pageSize: number;
  courtId?: string;
}): Promise<{ data: CourtInvitationDTO[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams({
    page: String(params.page),
    pageSize: String(params.pageSize),
  });
  if (params.courtId) qs.set('courtId', params.courtId);

  const res = await apiRequest<CourtInvitationDTO[]>(`/admin/invitations?${qs.toString()}`);
  return { data: res.data, meta: res.meta! };
}

export async function createInvitation(
  payload: CreateInvitationRequestDTO,
): Promise<CreateInvitationResponseDTO> {
  const res = await apiRequest<CreateInvitationResponseDTO>('/admin/invitations', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function revokeInvitation(id: string): Promise<CourtInvitationDTO> {
  const res = await apiRequest<CourtInvitationDTO>(`/admin/invitations/${id}/revoke`, {
    method: 'POST',
  });
  return res.data;
}

export async function fetchAuditLogs(params: {
  page: number;
  pageSize: number;
  action?: string;
  targetType?: string;
}): Promise<{ data: AuditLogDTO[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams({
    page: String(params.page),
    pageSize: String(params.pageSize),
  });
  if (params.action?.trim()) qs.set('action', params.action.trim());
  if (params.targetType?.trim()) qs.set('targetType', params.targetType.trim());

  const res = await apiRequest<AuditLogDTO[]>(`/admin/audit-logs?${qs.toString()}`);
  return { data: res.data, meta: res.meta! };
}

export async function fetchLawyers(params: {
  page: number;
  pageSize: number;
  status?: LawyerVerificationStatus | '';
  search?: string;
}): Promise<{ data: LawyerProfileDTO[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams({
    page: String(params.page),
    pageSize: String(params.pageSize),
  });
  if (params.status) qs.set('status', params.status);
  if (params.search?.trim()) qs.set('search', params.search.trim());
  const res = await apiRequest<LawyerProfileDTO[]>(`/admin/lawyers?${qs.toString()}`);
  return { data: res.data, meta: res.meta! };
}

export async function verifyLawyer(
  id: string,
  payload: VerifyLawyerRequestDTO,
): Promise<LawyerProfileDTO> {
  const res = await apiRequest<LawyerProfileDTO>(`/admin/lawyers/${id}/verify`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export interface SystemDiagnosticsDTO {
  checkedAt: string;
  postgres: { status: 'ok' | 'unavailable'; latencyMs: number | null };
  redis: { status: 'ok' | 'unavailable' };
  queues: Record<string, { waiting: number; active: number; failed: number }> | null;
  storage: { provider: string; status: 'ok' | 'unavailable' };
  aiService: { status: 'ok' | 'unavailable'; latencyMs: number | null };
  email: { enabled: boolean; provider: string };
}

export async function fetchSystemDiagnostics(): Promise<SystemDiagnosticsDTO> {
  const res = await apiRequest<SystemDiagnosticsDTO>('/admin/diagnostics');
  return res.data;
}
