import { Building2, FileClock, LayoutDashboard, MailPlus, Scale } from 'lucide-react';
import { Outlet } from 'react-router-dom';
import { AppShell, type NavItem } from '../../components/AppShell';

const SUPER_ADMIN_NAV: NavItem[] = [
  {
    to: '/super-admin/dashboard',
    label: 'Dashboard',
    icon: <LayoutDashboard className="h-4 w-4" aria-hidden="true" />,
  },
  {
    to: '/super-admin/courts',
    label: 'Courts',
    icon: <Building2 className="h-4 w-4" aria-hidden="true" />,
  },
  {
    to: '/super-admin/invitations',
    label: 'Invitations',
    icon: <MailPlus className="h-4 w-4" aria-hidden="true" />,
  },
  {
    to: '/super-admin/lawyers',
    label: 'Lawyers',
    icon: <Scale className="h-4 w-4" aria-hidden="true" />,
  },
  {
    to: '/super-admin/audit-logs',
    label: 'Audit Log',
    icon: <FileClock className="h-4 w-4" aria-hidden="true" />,
  },
];

export function SuperAdminLayout() {
  return (
    <AppShell navItems={SUPER_ADMIN_NAV} roleLabel="Super Admin">
      <Outlet />
    </AppShell>
  );
}
