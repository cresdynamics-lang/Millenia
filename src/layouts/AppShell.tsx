import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, Users, Target, FileText, Building2, UserCheck,
  DollarSign, Receipt, BookOpen, ArrowLeftRight, Wifi, CreditCard,
  FileBarChart, Headphones, BookMarked, Settings, ChevronLeft, ChevronRight,
  Search, LogOut, Menu, X, Package, Inbox, Clock, Handshake, Megaphone, Activity, UserCircle,
} from 'lucide-react'
import { useAuth } from '@/store/auth'
import { usePermissions } from '@/hooks/usePermissions'
import { NotificationBell } from '@/components/shared/NotificationBell'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import type { UserRole } from '@/types'

interface NavItem {
  label: string
  path: string
  icon: React.ComponentType<{ className?: string }>
  roles?: UserRole[]
  children?: NavItem[]
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Operations', path: '/operations', icon: LayoutDashboard },
  {
    label: 'CRM', path: '/crm', icon: Users, children: [
      { label: 'Leads', path: '/crm/leads', icon: Target },
      { label: 'Opportunities', path: '/crm/opportunities', icon: Target },
      { label: 'Quotes', path: '/crm/quotes', icon: FileText },
      { label: 'Customers', path: '/crm/customers', icon: Building2 },
    ],
  },
  {
    label: 'Sales Agents', path: '/sales-agents', icon: UserCheck, children: [
      { label: 'Agent Directory', path: '/sales-agents', icon: UserCheck },
      { label: 'My Dashboard', path: '/sales-agents/dashboard', icon: LayoutDashboard },
      { label: 'Manager View', path: '/sales-agents/manager', icon: FileBarChart, roles: ['admin', 'director', 'hod'] },
      { label: 'Commission Structures', path: '/sales-agents/structures', icon: DollarSign, roles: ['admin', 'director', 'hod'] },
      { label: 'Assignment Rules', path: '/sales-agents/assignment-rules', icon: Target, roles: ['admin', 'director', 'hod'] },
    ],
  },
  {
    label: 'Finance', path: '/finance', icon: DollarSign, children: [
      { label: 'Overview', path: '/finance', icon: LayoutDashboard },
      { label: 'Invoices', path: '/finance/invoices', icon: Receipt },
      { label: 'GL / Journal', path: '/finance/gl', icon: BookOpen },
      { label: 'AP / AR', path: '/finance/ap-ar', icon: ArrowLeftRight },
    ],
  },
  {
    label: 'ISP Billing', path: '/isp', icon: Wifi, children: [
      { label: 'Clients', path: '/isp/clients', icon: Users },
      { label: 'Service Plans', path: '/isp/plans', icon: FileBarChart },
      { label: 'Statements', path: '/isp/billing', icon: Receipt },
      { label: 'Payments', path: '/isp/payments', icon: CreditCard },
    ],
  },
  {
    label: 'Help Desk', path: '/helpdesk', icon: Headphones, children: [
      { label: 'Tickets', path: '/helpdesk/tickets', icon: Headphones },
      { label: 'Knowledge Base', path: '/helpdesk/kb', icon: BookMarked },
    ],
  },
  {
    label: 'Supply Chain', path: '/supply-chain', icon: Package, children: [
      { label: 'Requisitions', path: '/supply-chain/requisitions', icon: FileText },
      { label: 'Purchase Orders', path: '/supply-chain/purchase-orders', icon: Receipt },
      { label: 'Inventory', path: '/supply-chain/inventory', icon: Package },
      { label: 'Assets', path: '/supply-chain/assets', icon: Building2 },
      { label: 'Budgets', path: '/supply-chain/budgets', icon: DollarSign, roles: ['admin', 'director', 'hod'] },
    ],
  },
  { label: 'Acceptance Inbox', path: '/acceptance', icon: Inbox },
  {
    label: 'Projects', path: '/projects', icon: FileBarChart, children: [
      { label: 'All Projects', path: '/projects', icon: FileBarChart },
      { label: 'Timesheets', path: '/projects/timesheets', icon: Clock },
      { label: 'Approvals', path: '/projects/timesheets/approvals', icon: Receipt, roles: ['admin', 'director', 'hod'] },
    ],
  },
  {
    label: 'HR', path: '/hr', icon: UserCircle, children: [
      { label: 'Employees', path: '/hr/employees', icon: Users },
      { label: 'Payroll', path: '/hr/payroll', icon: DollarSign, roles: ['admin', 'director'] },
      { label: 'Remittances', path: '/hr/remittances', icon: Receipt, roles: ['admin', 'director'] },
      { label: 'Leave', path: '/hr/leave', icon: Clock },
      { label: 'Attendance', path: '/hr/attendance', icon: Clock },
      { label: 'Recruitment', path: '/hr/recruitment', icon: Target, roles: ['admin', 'director'] },
    ],
  },
  {
    label: 'BD Pipeline', path: '/bd', icon: Handshake, roles: ['admin', 'director'], children: [
      { label: 'Pipeline Board', path: '/bd', icon: Handshake, roles: ['admin', 'director'] },
      { label: 'Dashboard', path: '/bd/dashboard', icon: LayoutDashboard, roles: ['admin', 'director'] },
    ],
  },
  {
    label: 'Marketing', path: '/marketing', icon: Megaphone, children: [
      { label: 'Content Calendar', path: '/marketing/calendar', icon: FileText },
      { label: 'Campaigns', path: '/marketing/campaigns', icon: Target },
      { label: 'Effort Distribution', path: '/marketing/effort', icon: FileBarChart },
      { label: 'Brand Assets', path: '/marketing/assets', icon: BookMarked },
    ],
  },
  {
    label: 'Network', path: '/network', icon: Activity, children: [
      { label: 'Status Board', path: '/network', icon: Activity },
      { label: 'Alerts', path: '/network/alerts', icon: Headphones },
      { label: 'Maintenance', path: '/network/maintenance', icon: Clock, roles: ['admin', 'director', 'hod'] },
      { label: 'Uptime Report', path: '/network/uptime-report', icon: FileBarChart },
    ],
  },
  {
    label: 'Settings', path: '/settings', icon: Settings, roles: ['admin', 'director'], children: [
      { label: 'Users & Roles', path: '/settings/users', icon: Users },
      { label: 'Currency Config', path: '/settings/currency', icon: DollarSign },
    ],
  },
]

function canSeeNavItem(item: NavItem, role?: UserRole, isStaff?: boolean, email?: string): boolean {
  if (item.roles && role && !item.roles.includes(role) && role !== 'admin') return false
  if (isStaff && email !== 'agent@millenia.co.ke') {
    const staffPaths = ['/helpdesk', '/isp', '/acceptance', '/sales-agents']
    return staffPaths.some((p) => item.path.startsWith(p))
  }
  if (email === 'agent@millenia.co.ke') {
    const agentPaths = ['/sales-agents', '/helpdesk', '/acceptance']
    return agentPaths.some((p) => item.path.startsWith(p))
  }
  return true
}

export function AppShell() {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const { user, logout } = useAuth()
  const { isStaff, isDirector, isHod } = usePermissions()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const roleLabel = user?.role?.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase()) ?? ''

  const roleClass = isDirector ? 'role-director'
    : user?.email === 'agent@millenia.co.ke' ? 'role-agent'
    : isHod ? 'role-hod'
    : isStaff ? 'role-staff'
    : 'role-admin'

  const sidebar = (
    <aside className={cn(
      'neu-sidebar flex h-full flex-col transition-all',
      collapsed ? 'w-16' : 'w-64',
    )}>
      <div className="flex h-16 items-center justify-between px-4">
        {!collapsed && (
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-sm font-bold text-white shadow-[inset_2px_2px_4px_rgba(0,0,0,0.2),2px_2px_6px_rgba(27,42,107,0.3)]">M</div>
            <span className="font-bold tracking-tight text-primary">Millenia BOS</span>
          </div>
        )}
        <button className="neu-nav-item hidden rounded-xl p-1.5 lg:block" onClick={() => setCollapsed(!collapsed)}>
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
        <button className="neu-nav-item rounded-xl p-1.5 lg:hidden" onClick={() => setMobileOpen(false)}>
          <X className="h-5 w-5" />
        </button>
      </div>
      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {NAV_ITEMS.filter((item) => canSeeNavItem(item, user?.role, isStaff, user?.email)).map((item) => (
          <div key={item.path}>
            {item.children ? (
              <div>
                {!collapsed && <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-widest text-neutral-400">{item.label}</p>}
                {item.children.filter((child) => !child.roles || !user?.role || child.roles.includes(user.role) || user.role === 'admin').map((child) => (
                  <NavLink
                    key={child.path}
                    to={child.path}
                    end={child.path === '/finance' || child.path === '/operations'}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) => cn(
                      'neu-nav-item flex items-center gap-3 px-3 py-2.5 text-sm font-medium mb-0.5',
                      isActive ? 'neu-nav-active' : 'text-neutral-600',
                    )}
                  >
                    <child.icon className="h-4 w-4 shrink-0" />
                    {!collapsed && child.label}
                  </NavLink>
                ))}
              </div>
            ) : (
              <NavLink
                to={item.path}
                end
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) => cn(
                  'neu-nav-item flex items-center gap-3 px-3 py-2.5 text-sm font-medium mb-0.5',
                  isActive ? 'neu-nav-active' : 'text-neutral-600',
                )}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                {!collapsed && item.label}
              </NavLink>
            )}
          </div>
        ))}
      </nav>
    </aside>
  )

  return (
    <div className={cn('flex h-screen overflow-hidden', roleClass)}>
      <div className="hidden lg:block">{sidebar}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/30" onClick={() => setMobileOpen(false)} />
          <div className="absolute left-0 top-0 h-full">{sidebar}</div>
        </div>
      )}
      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="neu-header-bar flex h-16 items-center justify-between px-4 lg:px-6">
          <div className="flex items-center gap-3">
            <button className="neu-nav-item rounded-xl p-2 lg:hidden" onClick={() => setMobileOpen(true)}>
              <Menu className="h-5 w-5" />
            </button>
            <div className="relative hidden sm:block">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                placeholder="Search across modules..."
                className="neu-search h-9 w-64 pl-9 pr-3 text-sm"
              />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <NotificationBell />
            <div className="flex items-center gap-2">
              <div className="text-right hidden sm:block">
                <p className="text-sm font-semibold">{user?.name}</p>
                <Badge variant="primary" className="text-[10px] shadow-sm">{roleLabel}</Badge>
              </div>
              <button onClick={handleLogout} className="neu-nav-item rounded-xl p-2" title="Logout">
                <LogOut className="h-4 w-4 text-neutral-500" />
              </button>
            </div>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
