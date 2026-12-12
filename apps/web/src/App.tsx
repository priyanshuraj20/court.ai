import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import type { AnyUserRole } from '@court-ai/shared-types';
import { LoadingSkeleton } from './components/FeedbackStates';
import { AcceptInvitationPage } from './features/auth/AcceptInvitationPage';
import { ForbiddenPage, PortalPendingPage } from './features/auth/ForbiddenPage';
import { LoginPage } from './features/auth/LoginPage';
import { AuditLogsPage } from './features/super-admin/AuditLogsPage';
import { CourtsPage } from './features/super-admin/CourtsPage';
import { InvitationsPage } from './features/super-admin/InvitationsPage';
import { SuperAdminDashboardPage } from './features/super-admin/SuperAdminDashboardPage';
import { SuperAdminLayout } from './features/super-admin/SuperAdminLayout';
import { AuthProvider, useAuth } from './lib/auth-context';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 10_000,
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

function HomeRedirect() {
  const { user, isInitializing } = useAuth();
  if (isInitializing) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'SUPER_ADMIN') return <Navigate to="/super-admin/dashboard" replace />;
  return <Navigate to="/portal-pending" replace />;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<HomeRedirect />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/accept-invitation" element={<AcceptInvitationPage />} />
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
              <Route path="audit-logs" element={<AuditLogsPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}
