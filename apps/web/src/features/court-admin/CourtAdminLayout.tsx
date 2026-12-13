import { FileClock, Gavel, KeyRound, LayoutDashboard, Users } from 'lucide-react';
import { Outlet } from 'react-router-dom';
import { AppShell, type NavItem } from '../../components/AppShell';

const COURT_ADMIN_NAV: NavItem[] = [
  {
    to: '/court-admin/dashboard',
    label: 'Dashboard',
    icon: <LayoutDashboard className="h-4 w-4" aria-hidden="true" />,
  },
  {
    to: '/court-admin/judges',
    label: 'Judges',
    icon: <Gavel className="h-4 w-4" aria-hidden="true" />,
  },
  {
    to: '/court-admin/staff',
    label: 'Court Staff',
    icon: <Users className="h-4 w-4" aria-hidden="true" />,
  },
  {
    to: '/court-admin/licenses',
    label: 'Licenses',
    icon: <KeyRound className="h-4 w-4" aria-hidden="true" />,
  },
  {
    to: '/court-admin/audit-logs',
    label: 'Audit Log',
    icon: <FileClock className="h-4 w-4" aria-hidden="true" />,
  },
];

export function CourtAdminLayout() {
  return (
    <AppShell navItems={COURT_ADMIN_NAV} roleLabel="Court Admin">
      <Outlet />
    </AppShell>
  );
}
