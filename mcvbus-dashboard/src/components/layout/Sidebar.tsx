import { NavLink, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  Bus,
  MapPin,
  Route,
  ClipboardList,
  AlertTriangle,
  BarChart3,
  Users,
  ScrollText,
  Settings,
  Network,
  ChevronDown,
  Activity,
  Megaphone,
  ExternalLink,
} from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/utils'
import { usePermission } from '@/hooks/usePermission'
import { useUiStore } from '@/store/ui.store'
import { Badge } from '@/components/ui/badge'
import { PERMISSIONS, API_URL } from '@/lib/constants'
import { BroadcastModal } from '@/features/notifications/BroadcastModal'

const HANGFIRE_URL = `${API_URL.replace('/api/v1', '')}/jobs`

interface NavItem {
  label: string
  to: string
  icon: React.ElementType
  /** Any one of these grants access (OR). Omit to allow any authenticated user. */
  permissionKeys?: string[]
  superAdminOnly?: boolean
  badge?: () => number
}

export function Sidebar() {
  const { can, isSuperAdmin } = usePermission()
  const pendingCount = useUiStore((s) => s.pendingRequestsCount)
  const location = useLocation()
  const [networkOpen, setNetworkOpen] = useState(
    location.pathname.startsWith('/network'),
  )
  const [broadcastOpen, setBroadcastOpen] = useState(false)

  const mainNav: NavItem[] = [
    { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard, permissionKeys: [PERMISSIONS.ViewLiveMap] },
    { label: 'Trips',     to: '/trips',     icon: ClipboardList,   permissionKeys: [PERMISSIONS.ViewLiveMap, PERMISSIONS.ScheduleTrips] },
    {
      label: 'Requests',
      to: '/requests',
      icon: ClipboardList,
      permissionKeys: [PERMISSIONS.ApproveRequests],
      badge: () => pendingCount,
    },
    { label: 'Incidents', to: '/incidents', icon: AlertTriangle, permissionKeys: [PERMISSIONS.HandleIncidents] },
    { label: 'Reports',   to: '/reports',   icon: BarChart3,     permissionKeys: [PERMISSIONS.ViewReports] },
  ]

  const adminNav: NavItem[] = [
    { label: 'Users', to: '/users', icon: Users, permissionKeys: [PERMISSIONS.ManageUsers] },
  ]

  const networkItems: NavItem[] = [
    { label: 'Stops',  to: '/network/stops',  icon: MapPin, permissionKeys: [PERMISSIONS.ManageRoutes] },
    { label: 'Routes', to: '/network/routes', icon: Route,  permissionKeys: [PERMISSIONS.ManageRoutes] },
    { label: 'Buses',  to: '/network/buses',  icon: Bus,    permissionKeys: [PERMISSIONS.ManageBuses] },
  ]
  const visibleNetworkItems = networkItems.filter(
    (item) => !item.permissionKeys || item.permissionKeys.some(can),
  )

  const systemNav: NavItem[] = [
    // Gated by ViewAuditLogs on the backend (AuditLogsController.cs), not
    // SuperAdmin-only — an Admin granted the permission should see this.
    { label: 'Audit Logs', to: '/audit-logs', icon: ScrollText, permissionKeys: [PERMISSIONS.ViewAuditLogs] },
    // GET/PUT /settings really are [Authorize(Policy = "Role:SuperAdmin")] —
    // this one stays role-gated.
    { label: 'Settings',   to: '/settings',   icon: Settings,   superAdminOnly: true },
    { label: 'Jobs',       to: '/jobs',        icon: Activity,   permissionKeys: [PERMISSIONS.ViewReports] },
  ]
  const visibleSystemItems = systemNav.filter(
    (item) =>
      (!item.permissionKeys || item.permissionKeys.some(can)) &&
      (!item.superAdminOnly || isSuperAdmin()),
  )

  function NavItemLink({ item }: { item: NavItem }) {
    if (item.permissionKeys && !item.permissionKeys.some(can)) return null
    if (item.superAdminOnly && !isSuperAdmin()) return null
    const badgeCount = item.badge?.() ?? 0
    return (
      <NavLink
        to={item.to}
        className={({ isActive }) =>
          cn(
            'group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
            isActive
              ? 'bg-primary/15 text-primary'
              : 'text-muted-foreground hover:bg-accent hover:text-foreground',
          )
        }
      >
        <item.icon className="h-4 w-4 shrink-0" />
        {item.label}
        {badgeCount > 0 && (
          <Badge
            variant="secondary"
            className="ml-auto h-5 min-w-[20px] rounded-full bg-primary px-1.5 text-[10px] text-primary-foreground"
          >
            {badgeCount > 99 ? '99+' : badgeCount}
          </Badge>
        )}
      </NavLink>
    )
  }

  return (
    <aside className="flex h-full w-60 shrink-0 flex-col border-r border-border bg-card/50">
      {/* Logo */}
      <div className="flex h-16 items-center gap-2.5 border-b border-border px-5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
          <Bus className="h-4 w-4 text-primary-foreground" />
        </div>
        <div>
          <p className="text-sm font-semibold leading-none text-foreground">MCV Bus</p>
          <p className="text-[11px] text-muted-foreground">Admin Dashboard</p>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
        {/* Main */}
        <div className="space-y-0.5">
          {mainNav.map((item) => (
            <NavItemLink key={item.to} item={item} />
          ))}
        </div>

        {/* Network group — collapsible */}
        {visibleNetworkItems.length > 0 && (
          <div className="mt-4">
            <button
              onClick={() => setNetworkOpen((v) => !v)}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground/60 hover:text-muted-foreground"
            >
              <Network className="h-3.5 w-3.5" />
              Network
              <ChevronDown
                className={cn(
                  'ml-auto h-3.5 w-3.5 transition-transform',
                  networkOpen && 'rotate-180',
                )}
              />
            </button>
            {networkOpen && (
              <div className="mt-0.5 space-y-0.5">
                {visibleNetworkItems.map((item) => (
                  <NavItemLink key={item.to} item={item} />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Admin */}
        {adminNav.some((item) => !item.permissionKeys || item.permissionKeys.some(can)) && (
          <div className="mt-4">
            <p className="mb-1.5 px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground/60">
              Admin
            </p>
            <div className="space-y-0.5">
              {adminNav.map((item) => (
                <NavItemLink key={item.to} item={item} />
              ))}
            </div>
          </div>
        )}

        {/* System — Audit Logs (ViewAuditLogs) + Settings (SuperAdmin only) */}
        {visibleSystemItems.length > 0 && (
          <div className="mt-4">
            <p className="mb-1.5 px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground/60">
              System
            </p>
            <div className="space-y-0.5">
              {systemNav.map((item) => (
                <NavItemLink key={item.to} item={item} />
              ))}
            </div>
          </div>
        )}
      </nav>

      {/* Bottom utility area */}
      <div className="border-t border-border p-3 space-y-1">
        {/* Broadcast notification — BroadcastNotify permission */}
        {can(PERMISSIONS.BroadcastNotify) && (
          <button
            onClick={() => setBroadcastOpen(true)}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <Megaphone className="h-4 w-4 shrink-0" />
            Broadcast
          </button>
        )}

        {/* Hangfire dashboard — SuperAdmin only, external link */}
        {isSuperAdmin() && (
          <a
            href={HANGFIRE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <ExternalLink className="h-4 w-4 shrink-0" />
            Hangfire Dashboard
          </a>
        )}
      </div>

      <BroadcastModal open={broadcastOpen} onOpenChange={setBroadcastOpen} />
    </aside>
  )
}
