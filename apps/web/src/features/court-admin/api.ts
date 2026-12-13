import type {
  AuditLogDTO,
  CourtAdminDashboardDTO,
  CourtUserDTO,
  CreateLicenseRequestDTO,
  CreateLicenseResponseDTO,
  EntityStatus,
  LicenseDTO,
  LicenseRole,
  LicenseStatus,
  PaginationMeta,
} from '@court-ai/shared-types';
import { apiRequest } from '../../lib/api-client';

export async function fetchCourtAdminDashboard(): Promise<CourtAdminDashboardDTO> {
  const res = await apiRequest<CourtAdminDashboardDTO>('/court-admin/dashboard');
  return res.data;
}

export async function fetchCourtUsers(params: {
  role?: LicenseRole;
  status?: EntityStatus | '';
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<{ data: CourtUserDTO[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params.role) qs.set('role', params.role);
  if (params.status) qs.set('status', params.status);
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  const res = await apiRequest<CourtUserDTO[]>(`/court-admin/users?${qs.toString()}`);
  return { data: res.data, meta: res.meta! };
}

export async function updateCourtUserStatus(
  userId: string,
  status: EntityStatus,
): Promise<CourtUserDTO> {
  const action = status === 'active' ? 'activate' : 'deactivate';
  const res = await apiRequest<CourtUserDTO>(`/court-admin/users/${userId}/${action}`, {
    method: 'POST',
  });
  return res.data;
}

export async function fetchLicenses(params: {
  role?: LicenseRole | '';
  status?: LicenseStatus | '';
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<{ data: LicenseDTO[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params.role) qs.set('role', params.role);
  if (params.status) qs.set('status', params.status);
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  const res = await apiRequest<LicenseDTO[]>(`/court-admin/licenses?${qs.toString()}`);
  return { data: res.data, meta: res.meta! };
}

export async function createLicense(
  payload: CreateLicenseRequestDTO,
): Promise<CreateLicenseResponseDTO> {
  const res = await apiRequest<CreateLicenseResponseDTO>('/court-admin/licenses', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function revokeLicense(licenseId: string): Promise<LicenseDTO> {
  const res = await apiRequest<LicenseDTO>(`/court-admin/licenses/${licenseId}/revoke`, {
    method: 'POST',
  });
  return res.data;
}

export async function fetchCourtAuditLogs(params: {
  action?: string;
  targetType?: string;
  page?: number;
  pageSize?: number;
}): Promise<{ data: AuditLogDTO[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params.action?.trim()) qs.set('action', params.action.trim());
  if (params.targetType) qs.set('targetType', params.targetType);
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  const res = await apiRequest<AuditLogDTO[]>(`/court-admin/audit-logs?${qs.toString()}`);
  return { data: res.data, meta: res.meta! };
}
