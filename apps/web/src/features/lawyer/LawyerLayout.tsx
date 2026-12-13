import { FileText, FolderKanban, LayoutDashboard } from 'lucide-react';
import { Outlet } from 'react-router-dom';
import { AppShell, type NavItem } from '../../components/AppShell';

const LAWYER_NAV: NavItem[] = [
  {
    to: '/lawyer/dashboard',
    label: 'Dashboard',
    icon: <LayoutDashboard className="h-4 w-4" aria-hidden="true" />,
  },
  {
    to: '/lawyer/cases',
    label: 'Granted Cases',
    icon: <FolderKanban className="h-4 w-4" aria-hidden="true" />,
  },
  {
    to: '/lawyer/documents',
    label: 'My Documents & AI',
    icon: <FileText className="h-4 w-4" aria-hidden="true" />,
  },
];

export function LawyerLayout() {
  return (
    <AppShell navItems={LAWYER_NAV} roleLabel="Lawyer">
      <Outlet />
    </AppShell>
  );
}
