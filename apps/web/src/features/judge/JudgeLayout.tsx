import { CalendarClock, FolderKanban, LayoutDashboard } from 'lucide-react';
import { Outlet } from 'react-router-dom';
import { AppShell, type NavItem } from '../../components/AppShell';

const JUDGE_NAV: NavItem[] = [
  {
    to: '/judge/dashboard',
    label: 'Dashboard',
    icon: <LayoutDashboard className="h-4 w-4" aria-hidden="true" />,
  },
  {
    to: '/judge/cases',
    label: 'Assigned Cases',
    icon: <FolderKanban className="h-4 w-4" aria-hidden="true" />,
  },
  {
    to: '/judge/hearings',
    label: 'Hearings & Audio',
    icon: <CalendarClock className="h-4 w-4" aria-hidden="true" />,
  },
];

export function JudgeLayout() {
  return (
    <AppShell navItems={JUDGE_NAV} roleLabel="Judge">
      <Outlet />
    </AppShell>
  );
}
