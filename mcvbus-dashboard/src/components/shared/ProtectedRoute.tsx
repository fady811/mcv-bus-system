import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/store/auth.store'
import { usePermission } from '@/hooks/usePermission'

interface ProtectedRouteProps {
  /**
   * Permission key(s) required to access this route. A string[] passes if
   * the user has ANY one of the keys (e.g. Trips: ViewLiveMap OR
   * ScheduleTrips). SuperAdmin always passes. If absent, any authenticated
   * user passes.
   */
  permissionKey?: string | string[]
  /**
   * Optional role requirement. Checked after permissionKey.
   */
  role?: 'SuperAdmin' | 'Admin'
}

/**
 * Wrap route elements with <ProtectedRoute> in the router tree.
 * Redirects to /login preserving the intended destination in `state.from`.
 */
export function ProtectedRoute({ permissionKey, role }: ProtectedRouteProps) {
  const location = useLocation()
  const accessToken = useAuthStore((s) => s.accessToken)
  const { can, isSuperAdmin, user } = usePermission()

  // Not authenticated → redirect to login
  if (!accessToken) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  // Role check
  if (role && !isSuperAdmin()) {
    if (role === 'Admin' && user?.role !== 'Admin' && user?.role !== 'SuperAdmin') {
      return <Navigate to="/403" replace />
    }
    if (role === 'SuperAdmin' && !isSuperAdmin()) {
      return <Navigate to="/403" replace />
    }
  }

  // Permission check (SuperAdmin bypasses)
  const requiredKeys = permissionKey === undefined
    ? []
    : Array.isArray(permissionKey) ? permissionKey : [permissionKey]
  if (requiredKeys.length > 0 && !requiredKeys.some(can)) {
    return <Navigate to="/403" replace />
  }

  return <Outlet />
}
