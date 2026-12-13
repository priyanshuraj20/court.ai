import { QueryClient, QueryClientProvider, keepPreviousData } from '@tanstack/react-query';
import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import type { AnyUserRole } from '@court-ai/shared-types';
import { LoadingSkeleton } from './components/FeedbackStates';
import { AcceptInvitationPage } from './features/auth/AcceptInvitationPage';
import { ForbiddenPage, PortalPendingPage } from './features/auth/ForbiddenPage';
import { LoginPage } from './features/auth/LoginPage';
import { RegisterCitizenPage } from './features/auth/RegisterCitizenPage';
import { RegisterLawyerPage } from './features/auth/RegisterLawyerPage';
import { RegisterLicensePage } from './features/auth/RegisterLicensePage';
import { LandingPage } from './features/landing/LandingPage';
import { PublicCaseDetailPage } from './features/public/PublicCaseDetailPage';
import { PublicCaseSearchPage } from './features/public/PublicCaseSearchPage';
import { AuthProvider, useAuth } from './lib/auth-context';

const CitizenAssistantPage = lazy(() =>
  import('./features/citizen/CitizenAssistantPage').then((m) => ({ default: m.CitizenAssistantPage })),
);
const CitizenDashboardPage = lazy(() =>
  import('./features/citizen/CitizenDashboardPage').then((m) => ({ default: m.CitizenDashboardPage })),
);
const CitizenDocumentsPage = lazy(() =>
  import('./features/citizen/CitizenDocumentsPage').then((m) => ({ default: m.CitizenDocumentsPage })),
);
const CitizenLayout = lazy(() =>
  import('./features/citizen/CitizenLayout').then((m) => ({ default: m.CitizenLayout })),
);
const CitizenNotificationsPage = lazy(() =>
  import('./features/citizen/CitizenNotificationsPage').then((m) => ({ default: m.CitizenNotificationsPage })),
);
const CourtAdminDashboardPage = lazy(() =>
  import('./features/court-admin/CourtAdminDashboardPage').then((m) => ({ default: m.CourtAdminDashboardPage })),
);
const CourtAdminLayout = lazy(() =>
  import('./features/court-admin/CourtAdminLayout').then((m) => ({ default: m.CourtAdminLayout })),
);
const CourtAuditLogsPage = lazy(() =>
  import('./features/court-admin/CourtAuditLogsPage').then((m) => ({ default: m.CourtAuditLogsPage })),
);
const CourtUsersPage = lazy(() =>
  import('./features/court-admin/CourtUsersPage').then((m) => ({ default: m.CourtUsersPage })),
);
const LicensesPage = lazy(() =>
  import('./features/court-admin/LicensesPage').then((m) => ({ default: m.LicensesPage })),
);
const JudgeCaseDetailPage = lazy(() =>
  import('./features/judge/JudgeCaseDetailPage').then((m) => ({ default: m.JudgeCaseDetailPage })),
);
const JudgeCasesPage = lazy(() =>
  import('./features/judge/JudgeCasesPage').then((m) => ({ default: m.JudgeCasesPage })),
);
const JudgeDashboardPage = lazy(() =>
  import('./features/judge/JudgeDashboardPage').then((m) => ({ default: m.JudgeDashboardPage })),
);
const JudgeHearingWorkspacePage = lazy(() =>
  import('./features/judge/JudgeHearingWorkspacePage').then((m) => ({ default: m.JudgeHearingWorkspacePage })),
);
const JudgeHearingsPage = lazy(() =>
  import('./features/judge/JudgeHearingsPage').then((m) => ({ default: m.JudgeHearingsPage })),
);
const JudgeLayout = lazy(() =>
  import('./features/judge/JudgeLayout').then((m) => ({ default: m.JudgeLayout })),
);
const LawyerCaseDetailPage = lazy(() =>
  import('./features/lawyer/LawyerCaseDetailPage').then((m) => ({ default: m.LawyerCaseDetailPage })),
);
const LawyerCasesPage = lazy(() =>
  import('./features/lawyer/LawyerCasesPage').then((m) => ({ default: m.LawyerCasesPage })),
);
const LawyerDashboardPage = lazy(() =>
  import('./features/lawyer/LawyerDashboardPage').then((m) => ({ default: m.LawyerDashboardPage })),
);
const LawyerDocumentsPage = lazy(() =>
  import('./features/lawyer/LawyerDocumentsPage').then((m) => ({ default: m.LawyerDocumentsPage })),
);
const LawyerLayout = lazy(() =>
  import('./features/lawyer/LawyerLayout').then((m) => ({ default: m.LawyerLayout })),
);
const CaseDetailPage = lazy(() =>
  import('./features/staff/CaseDetailPage').then((m) => ({ default: m.CaseDetailPage })),
);
const CasesPage = lazy(() =>
  import('./features/staff/CasesPage').then((m) => ({ default: m.CasesPage })),
);
const HearingsPage = lazy(() =>
  import('./features/staff/HearingsPage').then((m) => ({ default: m.HearingsPage })),
);
const StaffDashboardPage = lazy(() =>
  import('./features/staff/StaffDashboardPage').then((m) => ({ default: m.StaffDashboardPage })),
);
const StaffLayout = lazy(() =>
  import('./features/staff/StaffLayout').then((m) => ({ default: m.StaffLayout })),
);
const AuditLogsPage = lazy(() =>
  import('./features/super-admin/AuditLogsPage').then((m) => ({ default: m.AuditLogsPage })),
);
const CourtsPage = lazy(() =>
  import('./features/super-admin/CourtsPage').then((m) => ({ default: m.CourtsPage })),
);
const InvitationsPage = lazy(() =>
  import('./features/super-admin/InvitationsPage').then((m) => ({ default: m.InvitationsPage })),
);
const LawyerVerificationPage = lazy(() =>
  import('./features/super-admin/LawyerVerificationPage').then((m) => ({ default: m.LawyerVerificationPage })),
);
const SuperAdminDashboardPage = lazy(() =>
  import('./features/super-admin/SuperAdminDashboardPage').then((m) => ({ default: m.SuperAdminDashboardPage })),
);
const SuperAdminLayout = lazy(() =>
  import('./features/super-admin/SuperAdminLayout').then((m) => ({ default: m.SuperAdminLayout })),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 2 * 60_000,
      gcTime: 10 * 60_000,
      placeholderData: keepPreviousData,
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
          <Suspense
            fallback={
              <div className="min-h-screen flex items-center justify-center p-8">
                <div className="w-full max-w-md">
                  <LoadingSkeleton rows={3} />
                </div>
              </div>
            }
          >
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
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}
