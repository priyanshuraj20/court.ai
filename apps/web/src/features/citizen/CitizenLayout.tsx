import { Bell, FileText, LayoutDashboard, MessageSquare, Search } from 'lucide-react';
import { Outlet } from 'react-router-dom';
import { AppShell, type NavItem } from '../../components/AppShell';

const CITIZEN_NAV: NavItem[] = [
  {
    to: '/citizen/dashboard',
    label: 'Dashboard',
    icon: <LayoutDashboard className="h-4 w-4" aria-hidden="true" />,
  },
  {
    to: '/cases',
    label: 'Public Case Search',
    icon: <Search className="h-4 w-4" aria-hidden="true" />,
  },
  {
    to: '/citizen/documents',
    label: 'My Orders & Explainer',
    icon: <FileText className="h-4 w-4" aria-hidden="true" />,
  },
  {
    to: '/citizen/assistant',
    label: 'Citizen Assistant',
    icon: <MessageSquare className="h-4 w-4" aria-hidden="true" />,
  },
  {
    to: '/citizen/notifications',
    label: 'Notifications',
    icon: <Bell className="h-4 w-4" aria-hidden="true" />,
  },
];

export function CitizenLayout() {
  return (
    <AppShell navItems={CITIZEN_NAV} roleLabel="Citizen">
      <Outlet />
    </AppShell>
  );
}
