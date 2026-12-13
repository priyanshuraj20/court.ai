import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import type { AnyUserRole } from '@court-ai/shared-types';
import { LoadingSkeleton } from './components/FeedbackStates';
import { AcceptInvitationPage } from './features/auth/AcceptInvitationPage';
import { ForbiddenPage, PortalPendingPage } from './features/auth/ForbiddenPage';
import { LoginPage } from './features/auth/LoginPage';
import { RegisterCitizenPage } from './features/auth/RegisterCitizenPage';
import { RegisterLawyerPage } from './features/auth/RegisterLawyerPage';
import { RegisterLicensePage } from './features/auth/RegisterLicensePage';
import { CitizenAssistantPage } from './features/citizen/CitizenAssistantPage';
import { CitizenDashboardPage } from './features/citizen/CitizenDashboardPage';
import { CitizenDocumentsPage } from './features/citizen/CitizenDocumentsPage';
import { CitizenLayout } from './features/citizen/CitizenLayout';
import { CitizenNotificationsPage } from './features/citizen/CitizenNotificationsPage';
import { PublicCaseDetailPage } from './features/public/PublicCaseDetailPage';
import { PublicCaseSearchPage } from './features/public/PublicCaseSearchPage';
import { CourtAdminDashboardPage } from './features/court-admin/CourtAdminDashboardPage';
import { CourtAdminLayout } from './features/court-admin/CourtAdminLayout';
import { CourtAuditLogsPage } from './features/court-admin/CourtAuditLogsPage';
import { CourtUsersPage } from './features/court-admin/CourtUsersPage';
import { LicensesPage } from './features/court-admin/LicensesPage';
import { JudgeCaseDetailPage } from './features/judge/JudgeCaseDetailPage';
import { JudgeCasesPage } from './features/judge/JudgeCasesPage';
import { JudgeDashboardPage } from './features/judge/JudgeDashboardPage';
import { JudgeHearingWorkspacePage } from './features/judge/JudgeHearingWorkspacePage';
import { JudgeHearingsPage } from './features/judge/JudgeHearingsPage';
import { JudgeLayout } from './features/judge/JudgeLayout';
import { LandingPage } from './features/landing/LandingPage';
import { LawyerCaseDetailPage } from './features/lawyer/LawyerCaseDetailPage';
import { LawyerCasesPage } from './features/lawyer/LawyerCasesPage';
import { LawyerDashboardPage } from './features/lawyer/LawyerDashboardPage';
import { LawyerDocumentsPage } from './features/lawyer/LawyerDocumentsPage';
import { LawyerLayout } from './features/lawyer/LawyerLayout';
import { CaseDetailPage } from './features/staff/CaseDetailPage';
import { CasesPage } from './features/staff/CasesPage';
import { HearingsPage } from './features/staff/HearingsPage';
import { StaffDashboardPage } from './features/staff/StaffDashboardPage';
import { StaffLayout } from './features/staff/StaffLayout';
import { AuditLogsPage } from './features/super-admin/AuditLogsPage';
import { CourtsPage } from './features/super-admin/CourtsPage';
import { InvitationsPage } from './features/super-admin/InvitationsPage';
import { LawyerVerificationPage } from './features/super-admin/LawyerVerificationPage';
import { SuperAdminDashboardPage } from './features/super-admin/SuperAdminDashboardPage';
import { SuperAdminLayout } from './features/super-admin/SuperAdminLayout';
import { AuthProvider, useAuth } from './lib/auth-context';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 60_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
    },
  },
});

function RoleGuard({ allowed, children }: { allowed: AnyUserRole[]; children: React.ReactNode }) {
  const { user, isInitializing } = useAuth();
  if (isInitializing) {
    return (
      <div className="min-h-screen flex items-center justify-center p-8">
        <div className="w-full max-w-md">
          <LoadingSkeleton rows={3} />
        </div>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (!allowed.includes(user.role)) return <Navigate to="/forbidden" replace />;
  return <>{children}</>;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/cases" element={<PublicCaseSearchPage />} />
            <Route path="/cases/:id" element={<PublicCaseDetailPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/accept-invitation" element={<AcceptInvitationPage />} />
            <Route path="/register/license" element={<RegisterLicensePage />} />
            <Route path="/register/lawyer" element={<RegisterLawyerPage />} />
            <Route path="/register/citizen" element={<RegisterCitizenPage />} />
            <Route path="/forbidden" element={<ForbiddenPage />} />
            <Route path="/portal-pending" element={<PortalPendingPage />} />

            <Route
              path="/super-admin"
              element={
                <RoleGuard allowed={['SUPER_ADMIN']}>
                  <SuperAdminLayout />
                </RoleGuard>
              }
            >
              <Route path="dashboard" element={<SuperAdminDashboardPage />} />
              <Route path="courts" element={<CourtsPage />} />
              <Route path="invitations" element={<InvitationsPage />} />
              <Route path="lawyers" element={<LawyerVerificationPage />} />
              <Route path="audit-logs" element={<AuditLogsPage />} />
            </Route>

            <Route
              path="/court-admin"
              element={
                <RoleGuard allowed={['COURT_ADMIN']}>
                  <CourtAdminLayout />
                </RoleGuard>
              }
            >
              <Route path="dashboard" element={<CourtAdminDashboardPage />} />
              <Route path="judges" element={<CourtUsersPage role="JUDGE" />} />
              <Route path="staff" element={<CourtUsersPage role="COURT_STAFF" />} />
              <Route path="licenses" element={<LicensesPage />} />
              <Route path="audit-logs" element={<CourtAuditLogsPage />} />
            </Route>

            <Route
              path="/court-staff"
              element={
                <RoleGuard allowed={['COURT_STAFF']}>
                  <StaffLayout />
                </RoleGuard>
              }
            >
              <Route path="dashboard" element={<StaffDashboardPage />} />
              <Route path="cases" element={<CasesPage />} />
              <Route path="cases/:id" element={<CaseDetailPage />} />
              <Route path="hearings" element={<HearingsPage />} />
            </Route>

            <Route
              path="/judge"
              element={
                <RoleGuard allowed={['JUDGE']}>
                  <JudgeLayout />
                </RoleGuard>
              }
            >
              <Route path="dashboard" element={<JudgeDashboardPage />} />
              <Route path="cases" element={<JudgeCasesPage />} />
              <Route path="cases/:id" element={<JudgeCaseDetailPage />} />
              <Route path="hearings" element={<JudgeHearingsPage />} />
              <Route path="hearings/:id" element={<JudgeHearingWorkspacePage />} />
            </Route>

            <Route
              path="/lawyer"
              element={
                <RoleGuard allowed={['LAWYER']}>
                  <LawyerLayout />
                </RoleGuard>
              }
            >
              <Route path="dashboard" element={<LawyerDashboardPage />} />
              <Route path="cases" element={<LawyerCasesPage />} />
              <Route path="cases/:id" element={<LawyerCaseDetailPage />} />
              <Route path="documents" element={<LawyerDocumentsPage />} />
            </Route>

            <Route
              path="/citizen"
              element={
                <RoleGuard allowed={['CITIZEN']}>
                  <CitizenLayout />
                </RoleGuard>
              }
            >
              <Route path="dashboard" element={<CitizenDashboardPage />} />
              <Route path="documents" element={<CitizenDocumentsPage />} />
              <Route path="assistant" element={<CitizenAssistantPage />} />
              <Route path="notifications" element={<CitizenNotificationsPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}
