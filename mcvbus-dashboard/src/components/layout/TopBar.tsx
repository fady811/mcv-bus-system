import { useState, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { LogOut, KeyRound, Wifi, WifiOff, Sun, Moon, Clock } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { NotificationBell } from '@/components/shared/NotificationBell'
import { ChangePasswordModal } from '@/features/auth/ChangePasswordModal'
import { useAuthStore } from '@/store/auth.store'
import { useUiStore } from '@/store/ui.store'
import { authApi } from '@/api/auth.api'
import { REFRESH_TOKEN_KEY } from '@/lib/constants'
import { useTheme } from '@/hooks/useTheme'
import { cn } from '@/lib/utils'

/** Map route paths to human-readable titles */
const PAGE_TITLES: Record<string, string> = {
  '/dashboard':      'Dashboard',
  '/trips':          'Trips',
  '/requests':       'Requests',
  '/incidents':      'Incidents',
  '/reports':        'Reports',
  '/users':          'Users',
  '/network/stops':  'Stops',
  '/network/routes': 'Routes',
  '/network/buses':  'Buses',
  '/audit-logs':     'Audit Logs',
  '/settings':       'Settings',
}

function getPageTitle(pathname: string): string {
  if (PAGE_TITLES[pathname]) return PAGE_TITLES[pathname]
  if (/^\/trips\/\d+$/.test(pathname)) return 'Trip Detail'
  return ''
}

function initials(name: string) {
  return name.split(' ').slice(0, 2).map((s) => s[0]).join('').toUpperCase()
}

// ── Theme toggle ──────────────────────────────────────────────────────────

function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  const isDark = theme === 'dark'

  return (
    <TooltipProvider delayDuration={300}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9"
            onClick={() => setTheme(isDark ? 'light' : 'dark')}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">
          <p className="text-xs">{isDark ? 'Light mode' : 'Dark mode'}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

// ── TopBar ────────────────────────────────────────────────────────────────

// ── Rate-limit countdown banner ───────────────────────────────────────────

function RateLimitBanner() {
  const { rateLimitedUntil, clearRateLimit } = useUiStore()
  const [secondsLeft, setSecondsLeft] = useState(0)

  useEffect(() => {
    if (!rateLimitedUntil) return
    const tick = () => {
      const remaining = Math.ceil((rateLimitedUntil - Date.now()) / 1000)
      if (remaining <= 0) {
        clearRateLimit()
        setSecondsLeft(0)
      } else {
        setSecondsLeft(remaining)
      }
    }
    tick()
    const id = setInterval(tick, 500)
    return () => clearInterval(id)
  }, [rateLimitedUntil, clearRateLimit])

  if (!rateLimitedUntil || secondsLeft <= 0) return null

  const m = Math.floor(secondsLeft / 60)
  const s = String(secondsLeft % 60).padStart(2, '0')

  return (
    <div className="flex items-center gap-1.5 rounded-full bg-red-500/10 px-3 py-1 text-xs font-medium text-red-500">
      <Clock className="h-3 w-3" />
      Rate limited — retry in{' '}
      <span className="font-mono">{m > 0 ? `${m}:${s}` : `${secondsLeft}s`}</span>
    </div>
  )
}

// ── TopBar ────────────────────────────────────────────────────────────────

export function TopBar({ onMobileMenuToggle }: { onMobileMenuToggle?: () => void }) {
  const { user, clearAuth } = useAuthStore()
  const signalROffline = useUiStore((s) => s.signalROffline)
  const navigate = useNavigate()
  const location = useLocation()
  const pageTitle = getPageTitle(location.pathname)
  const [changePasswordOpen, setChangePasswordOpen] = useState(false)

  async function handleLogout() {
    const rt = localStorage.getItem(REFRESH_TOKEN_KEY)
    if (rt) {
      try {
        await authApi.logout({ refreshToken: rt })
      } catch {
        // Ignore — clear local state regardless
      }
    }
    clearAuth()
    navigate('/login', { replace: true })
  }

  return (
    <header className="flex h-16 shrink-0 items-center gap-4 border-b border-border bg-card/50 px-6">
      {/* Mobile menu toggle */}
      {onMobileMenuToggle && (
        <button
          onClick={onMobileMenuToggle}
          className="mr-1 rounded-md p-1.5 text-muted-foreground hover:bg-accent md:hidden"
          aria-label="Open menu"
        >
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
      )}

      {/* Page title */}
      <h1 className="flex-1 text-base font-semibold text-foreground">{pageTitle}</h1>

      {/* Rate-limit banner */}
      <RateLimitBanner />

      {/* SignalR offline indicator */}
      {signalROffline && (
        <div className="flex items-center gap-1.5 rounded-full bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-500">
          <WifiOff className="h-3 w-3" />
          Real-time offline
        </div>
      )}

      {!signalROffline && (
        <div className="hidden items-center gap-1 text-xs text-green-500/70 md:flex">
          <Wifi className="h-3 w-3" />
          Live
        </div>
      )}

      <Separator orientation="vertical" className="h-5" />

      {/* Theme toggle */}
      <ThemeToggle />

      {/* Notification bell */}
      <NotificationBell />

      <Separator orientation="vertical" className="h-5" />

      {/* User avatar menu */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button className="flex items-center gap-2.5 rounded-lg p-1.5 hover:bg-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <Avatar className="h-7 w-7">
              <AvatarFallback className="bg-primary/20 text-[11px] font-semibold text-primary">
                {user ? initials(user.fullName) : '?'}
              </AvatarFallback>
            </Avatar>
            <div className="hidden text-left md:block">
              <p className="text-xs font-medium leading-none text-foreground">{user?.fullName}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">{user?.role}</p>
            </div>
          </button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end" className="w-52 border-border bg-card" sideOffset={8}>
          <DropdownMenuLabel className="py-2.5">
            <p className="text-sm font-medium">{user?.fullName}</p>
            <div className="mt-1 flex items-center gap-1.5">
              <Badge
                variant="secondary"
                className={cn(
                  'rounded-sm px-1.5 py-0 text-[10px]',
                  user?.role === 'SuperAdmin' && 'bg-primary/20 text-primary',
                )}
              >
                {user?.role}
              </Badge>
              <span className="text-[11px] text-muted-foreground">{user?.employeeNumber}</span>
            </div>
          </DropdownMenuLabel>

          <DropdownMenuSeparator className="bg-border" />

          <DropdownMenuItem
            className="cursor-pointer gap-2 text-sm"
            onClick={() => setChangePasswordOpen(true)}
          >
            <KeyRound className="h-4 w-4 text-muted-foreground" />
            Change Password
          </DropdownMenuItem>

          <DropdownMenuSeparator className="bg-border" />

          <DropdownMenuItem
            className="cursor-pointer gap-2 text-sm text-destructive focus:text-destructive"
            onClick={handleLogout}
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <ChangePasswordModal open={changePasswordOpen} onOpenChange={setChangePasswordOpen} />
    </header>
  )
}
