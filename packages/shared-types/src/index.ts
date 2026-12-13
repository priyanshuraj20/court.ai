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

export interface EmailDeliveryStatusDTO {
  sent: boolean;
  queued?: boolean;
  status?: 'disabled' | 'queued' | 'sending' | 'sent' | 'failed';
  provider: 'disabled' | 'smtp';
  reason?: string;
}

export interface CreateInvitationResponseDTO {
  invitation: CourtInvitationDTO;
  /** Returned once at creation time for copying/sharing; never stored raw or logged. */
  oneTimeToken: string;
  inviteUrl: string;
  emailDelivery?: EmailDeliveryStatusDTO;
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
  emailDelivery?: EmailDeliveryStatusDTO;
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

export type CaseType = 'CIVIL' | 'CRIMINAL' | 'WRIT' | 'FAMILY' | 'COMMERCIAL' | 'OTHER';
export type CaseStatus =
  | 'filed'
  | 'scrutiny'
  | 'listed'
  | 'heard'
  | 'order_reserved'
  | 'disposed'
  | 'adjourned';
export type CaseVisibility = 'restricted' | 'public';
export type HearingStatus = 'scheduled' | 'completed' | 'adjourned' | 'cancelled' | 'rescheduled';
export type DocumentType =
  | 'pleading'
  | 'order'
  | 'judgment'
  | 'evidence'
  | 'personal_upload'
  | 'other';
export type DocumentVisibility = 'private' | 'case_shared' | 'public';
export type DocumentStatus =
  | 'uploaded'
  | 'queued'
  | 'processing'
  | 'ready'
  | 'failed'
  | 'needs_review';

export interface CasePartiesDTO {
  petitioner: string;
  respondent: string;
  petitionerAdvocate?: string;
  respondentAdvocate?: string;
}

export interface JudgeOptionDTO {
  id: string;
  name: string;
  email: string;
}

export interface CaseDTO {
  id: string;
  courtId: string;
  caseNumber: string;
  year: number;
  caseType: CaseType;
  title: string;
  status: CaseStatus;
  filingDate: string;
  assignedJudgeId: string | null;
  assignedJudgeName: string | null;
  visibility: CaseVisibility;
  parties: CasePartiesDTO;
  publicPartiesSummary: string | null;
  isDemoData: boolean;
  sourceLabel: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CaseEventDTO {
  id: string;
  caseId: string;
  eventType: string;
  actorId: string | null;
  actorName: string | null;
  visibility: 'internal' | 'public';
  eventTime: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface HearingDTO {
  id: string;
  caseId: string;
  caseNumber: string;
  caseTitle: string;
  judgeId: string;
  judgeName: string;
  scheduledAt: string;
  courtroom: string;
  purpose: string;
  status: HearingStatus;
  rescheduledFromId: string | null;
  visibility: CaseVisibility;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentDTO {
  id: string;
  caseId: string | null;
  courtId: string | null;
  ownerId: string;
  title: string;
  documentType: DocumentType;
  mimeType: string;
  sizeBytes: number;
  checksumSha256: string;
  pageCount: number | null;
  visibility: DocumentVisibility;
  status: DocumentStatus;
  extractionVersion: number;
  attemptCount: number;
  errorCategory: string | null;
  errorMessageSafe: string | null;
  isDemoData: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CaseDetailDTO extends CaseDTO {
  events: CaseEventDTO[];
  hearings: HearingDTO[];
  documents: DocumentDTO[];
}

export interface CreateCaseRequestDTO {
  caseNumber?: string;
  year: number;
  caseType: CaseType;
  title: string;
  filingDate: string;
  visibility?: CaseVisibility;
  assignedJudgeId?: string | null;
  parties: CasePartiesDTO;
  publicPartiesSummary?: string | null;
}

export interface UpdateCaseStatusRequestDTO {
  status: CaseStatus;
  notes?: string;
}

export interface AssignJudgeRequestDTO {
  judgeId: string | null;
}

export interface CreateHearingRequestDTO {
  caseId: string;
  judgeId: string;
  scheduledAt: string;
  courtroom: string;
  purpose: string;
  visibility?: CaseVisibility;
}

export interface UpdateHearingRequestDTO {
  scheduledAt?: string;
  courtroom?: string;
  purpose?: string;
  judgeId?: string;
  status?: HearingStatus;
  visibility?: CaseVisibility;
  notes?: string;
}

export interface StaffDashboardDTO {
  court: {
    id: string;
    name: string;
    code: string;
    location: string;
    status: EntityStatus;
  };
  counts: {
    totalCases: number;
    activeCases: number;
    pendingScrutinyCases: number;
    todayHearings: number;
    upcomingHearings: number;
    pendingOrFailedDocuments: number;
  };
  todayHearingsList: HearingDTO[];
  upcomingHearingsList: HearingDTO[];
  recentCases: CaseDTO[];
  pendingDocuments: DocumentDTO[];
}

export type TranscriptStatus =
  | 'uploaded'
  | 'queued'
  | 'processing'
  | 'ready'
  | 'needs_review'
  | 'failed';

export type TranscriptReviewStatus = 'draft' | 'reviewed' | 'approved';
export type SegmentReviewStatus = 'draft' | 'edited' | 'confirmed';
export type SummarySourceType = 'transcript' | 'document' | 'multi_document';
export type SummaryReviewStatus = 'draft' | 'reviewed' | 'approved' | 'rejected';

export interface TranscriptSegmentDTO {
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
  reviewStatus: SegmentReviewStatus;
  editedBy: string | null;
  editedAt: string | null;
}

export interface TranscriptDTO {
  id: string;
  hearingId: string;
  courtId: string;
  storageProvider: string;
  audioMimeType: string;
  audioSizeBytes: number;
  durationMs: number | null;
  status: TranscriptStatus;
  reviewStatus: TranscriptReviewStatus;
  provider: string | null;
  model: string | null;
  language: string | null;
  isDemoData: boolean;
  attemptCount: number;
  errorCategory: string | null;
  errorMessageSafe: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  segments?: TranscriptSegmentDTO[];
}

export interface CitationDTO {
  sourceType: 'document' | 'transcript';
  documentId?: string;
  documentTitle?: string;
  pageNumber?: number;
  transcriptId?: string;
  segmentId?: string;
  startMs?: number;
  endMs?: number;
  snippet: string;
}

export interface SummaryContentDTO {
  keyIssues: string[];
  argumentsSummary: string[];
  directionsOrOrders: string[];
  nextSteps: string[];
}

export interface SummaryDTO {
  id: string;
  sourceType: SummarySourceType;
  sourceId: string;
  caseId: string | null;
  courtId: string | null;
  language: LanguageCode;
  originalContent: SummaryContentDTO;
  editedContent: SummaryContentDTO | null;
  citations: CitationDTO[];
  model: string;
  isAiGenerated: true;
  isDemoData: boolean;
  reviewStatus: SummaryReviewStatus;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface JudgeDashboardDTO {
  court: {
    id: string;
    name: string;
    code: string;
    location: string;
    status: EntityStatus;
  };
  counts: {
    assignedCases: number;
    todayHearings: number;
    upcomingHearings: number;
    pendingTranscriptReviews: number;
    pendingSummaryReviews: number;
  };
  todayHearingsList: HearingDTO[];
  upcomingHearingsList: HearingDTO[];
  recentAssignedCases: CaseDTO[];
}

export interface JudgeHearingDetailDTO extends HearingDTO {
  caseStatus: CaseStatus;
  caseType: CaseType;
  transcript: TranscriptDTO | null;
  summaries: SummaryDTO[];
}

export interface CaseAiQaRequestDTO {
  question: string;
  documentIds?: string[];
}

export interface CaseAiQaResponseDTO {
  answer: string;
  abstained: boolean;
  citations: CitationDTO[];
  model: string;
  isAiGenerated: true;
  isDemoData: boolean;
}

export interface CaseAiCompareRequestDTO {
  documentIds: string[];
  focusQuestion?: string;
}

export interface CaseAiCompareResponseDTO {
  comparisonSummary: string;
  agreements: string[];
  discrepancies: string[];
  citations: CitationDTO[];
  model: string;
  isAiGenerated: true;
  isDemoData: boolean;
}

export type LawyerVerificationStatus = 'pending' | 'approved' | 'rejected';

export interface LawyerProfileDTO {
  id: string;
  userId: string;
  name: string;
  email: string;
  enrolmentNumber: string;
  verificationStatus: LawyerVerificationStatus;
  reviewedBy: string | null;
  reviewedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LawyerRegisterRequestDTO {
  name: string;
  email: string;
  password: string;
  enrolmentNumber: string;
}

export interface VerifyLawyerRequestDTO {
  verificationStatus: 'approved' | 'rejected';
  rejectionReason?: string;
}

export interface CaseAccessGrantDTO {
  id: string;
  caseId: string;
  userId: string;
  userName: string;
  userEmail: string;
  accessType: 'judge_assignment' | 'lawyer_representation' | 'read_only';
  grantedBy: string;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export interface GrantLawyerAccessRequestDTO {
  lawyerUserId: string;
  accessType?: 'lawyer_representation' | 'read_only';
  expiresAt?: string;
}

export interface LawyerDashboardDTO {
  verificationStatus: LawyerVerificationStatus;
  enrolmentNumber: string;
  rejectionReason: string | null;
  counts: {
    grantedCases: number;
    privateDocuments: number;
    readyDocuments: number;
  };
  recentCases: CaseDTO[];
  recentDocuments: DocumentDTO[];
}

export interface DocumentSummaryResponseDTO {
  documentId: string;
  documentTitle: string;
  summary: string;
  keyPoints: string[];
  citations: CitationDTO[];
  model: string;
  isAiGenerated: true;
}

export interface DocumentExtractResponseDTO {
  documentId: string;
  documentTitle: string;
  parties: string[];
  keyDates: string[];
  reliefSought: string[];
  keyClauses: string[];
  citations: CitationDTO[];
  model: string;
  isAiGenerated: true;
}

// ============================================================================
// Prompt 5B: Public Case Search & Citizen Workspace DTOs
// ============================================================================

export interface CitizenRegisterRequestDTO {
  name: string;
  email: string;
  password: string;
  preferredLanguage?: LanguageCode;
}

export interface PublicCaseDTO {
  id: string;
  courtId: string;
  courtName: string;
  courtCode: string;
  caseNumber: string;
  year: number;
  caseType: CaseType;
  title: string;
  status: CaseStatus;
  filingDate: string;
  publicPartiesSummary: string | null;
  nextHearingAt: string | null;
  updatedAt: string;
}

export interface PublicCaseHearingDTO {
  id: string;
  scheduledAt: string;
  courtroom: string;
  purpose: string;
  status: HearingStatus;
}

export interface PublicCaseTimelineEventDTO {
  id: string;
  eventType: string;
  eventTime: string;
  summary: string;
}

export interface PublicCaseDetailDTO extends PublicCaseDTO {
  hearings: PublicCaseHearingDTO[];
  timeline: PublicCaseTimelineEventDTO[];
}

export interface NotificationPreferencesDTO {
  inApp: boolean;
  email: boolean;
}

export interface TrackedCaseDTO {
  id: string;
  caseId: string;
  notificationPreferences: NotificationPreferencesDTO;
  createdAt: string;
  caseRecord: PublicCaseDTO;
}

export interface NotificationDTO {
  id: string;
  caseId: string | null;
  eventId: string | null;
  channel: 'in_app' | 'email';
  title: string;
  bodySafe: string;
  deliveryStatus: 'pending' | 'sent' | 'failed';
  readAt: string | null;
  sentAt: string | null;
  createdAt: string;
}

export interface CitizenOrderExplainRequestDTO {
  documentId: string;
  language?: LanguageCode;
}

export interface CitizenOrderExplainResponseDTO {
  documentId: string;
  documentTitle: string;
  language: LanguageCode;
  plainSummary: string;
  nextSteps: string[];
  importantDates: string[];
  citations: CitationDTO[];
  disclaimer: string;
  model: string;
  isAiGenerated: true;
}

export interface CitizenAssistantRequestDTO {
  conversationId?: string;
  caseId?: string;
  documentId?: string;
  message: string;
  language?: LanguageCode;
}

export interface CitizenMessageDTO {
  id: string;
  conversationId: string;
  sender: 'user' | 'assistant';
  intent: string | null;
  content: string;
  citations: CitationDTO[];
  language: LanguageCode;
  createdAt: string;
}

export interface CitizenConversationDTO {
  id: string;
  caseId: string | null;
  documentId: string | null;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
  messages: CitizenMessageDTO[];
}
