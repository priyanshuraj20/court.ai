export type GlobalRole = 'NONE' | 'SUPER_ADMIN' | 'LAWYER' | 'CITIZEN';
export type CourtRole = 'COURT_ADMIN' | 'COURT_STAFF' | 'JUDGE';
export type AnyUserRole = 'SUPER_ADMIN' | 'LAWYER' | 'CITIZEN' | CourtRole;
export type EntityStatus = 'active' | 'inactive';
export type LanguageCode = 'en' | 'hi';

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface ApiSuccessResponse<T> {
  data: T;
  meta?: PaginationMeta;
}

export interface ApiErrorDetail {
  field?: string;
  message: string;
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[];
    correlationId: string;
  };
}

export interface AuthUserDTO {
  id: string;
  name: string;
  email: string;
  role: AnyUserRole;
  courtId: string | null;
  courtName: string | null;
  preferredLanguage: LanguageCode;
  status: EntityStatus;
}

export interface LoginRequestDTO {
  email: string;
  password: string;
}

export interface AuthSessionDTO {
  accessToken: string;
  user: AuthUserDTO;
}

export interface AcceptInvitationRequestDTO {
  token: string;
  name: string;
  email: string;
  password: string;
}

export interface CourtDTO {
  id: string;
  name: string;
  code: string;
  location: string;
  description: string | null;
  status: EntityStatus;
  deactivatedAt: string | null;
  createdAt: string;
  updatedAt: string;
  _count?: {
    userCourtRoles: number;
    invitations: number;
  };
}

export interface CreateCourtRequestDTO {
  name: string;
  code: string;
  location: string;
  description?: string;
}

export interface UpdateCourtRequestDTO {
  name?: string;
  code?: string;
  location?: string;
  description?: string | null;
}

export type InvitationStatus = 'pending' | 'accepted' | 'expired' | 'revoked';

export interface CourtInvitationDTO {
  id: string;
  courtId: string;
  courtName: string;
  email: string;
  status: InvitationStatus;
  expiresAt: string;
  usedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export interface CreateInvitationRequestDTO {
  courtId: string;
  email: string;
  expiresInHours?: number;
}

export interface CreateInvitationResponseDTO {
  invitation: CourtInvitationDTO;
  /** Returned once at creation time for copying/sharing; never stored raw or logged. */
  oneTimeToken: string;
  inviteUrl: string;
}

export interface AuditLogDTO {
  id: string;
  actorId: string | null;
  actorName: string | null;
  actorEmail: string | null;
  courtId: string | null;
  courtName: string | null;
  action: string;
  targetType: string;
  targetId: string;
  correlationId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface SuperAdminDashboardDTO {
  counts: {
    totalCourts: number;
    activeCourts: number;
    inactiveCourts: number;
    activeCourtAdmins: number;
    pendingInvitations: number;
  };
  recentCourts: CourtDTO[];
  recentAuditLogs: AuditLogDTO[];
}

export type LicenseRole = 'JUDGE' | 'COURT_STAFF';
export type LicenseStatus = 'pending' | 'accepted' | 'expired' | 'revoked';

export interface LicenseDTO {
  id: string;
  courtId: string;
  courtName: string;
  role: LicenseRole;
  intendedEmail: string;
  status: LicenseStatus;
  expiresAt: string;
  usedAt: string | null;
  revokedAt: string | null;
  redeemedByUserId: string | null;
  createdAt: string;
}

export interface CreateLicenseRequestDTO {
  role: LicenseRole;
  intendedEmail: string;
  expiresInHours?: number;
}

export interface CreateLicenseResponseDTO {
  license: LicenseDTO;
  /** Displayed once in creator UI modal; normalized/hashed at rest and never logged. */
  oneTimeKey: string;
  registerUrl: string;
}

export interface RegisterWithLicenseRequestDTO {
  name: string;
  email: string;
  password: string;
  licenseKey: string;
}

export interface CourtUserDTO {
  id: string;
  name: string;
  email: string;
  role: LicenseRole;
  status: EntityStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CourtAdminDashboardDTO {
  court: {
    id: string;
    name: string;
    code: string;
    location: string;
    status: EntityStatus;
  };
  counts: {
    totalJudges: number;
    activeJudges: number;
    totalStaff: number;
    activeStaff: number;
    activeUsers: number;
    inactiveUsers: number;
    pendingLicenses: number;
    expiredLicenses: number;
  };
  recentAuditLogs: AuditLogDTO[];
}
