import { useAuthStore } from '@/store/auth.store'

/**
 * Permission helpers for the current user.
 *
 * Hard rule (CLAUDE.md §5): ownership ≠ permission.
 * Row-level ownership (e.g. a driver starting their own trip) is checked
 * in the API handler, NOT here. Use these only for feature-level guards.
 */
export function usePermission() {
  const user = useAuthStore((s) => s.user)

  /** True when the user has the given permission key in their JWT claims */
  function hasPermission(key: string): boolean {
    return user?.permissions.includes(key) ?? false
  }

  /** True for SuperAdmin — bypasses all permission checks on the backend */
  function isSuperAdmin(): boolean {
    return user?.role === 'SuperAdmin'
  }

  /** True for SuperAdmin or Admin */
  function isAdmin(): boolean {
    return user?.role === 'SuperAdmin' || user?.role === 'Admin'
  }

  /** Convenience: hasPermission OR isSuperAdmin (SuperAdmin always wins) */
  function can(key: string): boolean {
    return isSuperAdmin() || hasPermission(key)
  }

  return { hasPermission, isSuperAdmin, isAdmin, can, user }
}
