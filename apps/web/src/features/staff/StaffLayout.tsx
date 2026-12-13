import { CalendarClock, FolderKanban, LayoutDashboard } from 'lucide-react';
import { Outlet } from 'react-router-dom';
import { AppShell, type NavItem } from '../../components/AppShell';

const STAFF_NAV: NavItem[] = [
  {
    to: '/court-staff/dashboard',
    label: 'Dashboard',
    icon: <LayoutDashboard className="h-4 w-4" aria-hidden="true" />,
  },
  {
    to: '/court-staff/cases',
    label: 'Cases',
    icon: <FolderKanban className="h-4 w-4" aria-hidden="true" />,
  },
  {
    to: '/court-staff/hearings',
    label: 'Hearings',
    icon: <CalendarClock className="h-4 w-4" aria-hidden="true" />,
  },
];

export function StaffLayout() {
  return (
    <AppShell navItems={STAFF_NAV} roleLabel="Court Staff">
      <Outlet />
    </AppShell>
  );
}
