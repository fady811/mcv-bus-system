/**
 * All routes declared upfront. Pages are lazy-loaded so the initial bundle
 * stays small — only the login page loads eagerly since it's always first.
 *
 * AppBootstrap wraps the tree and handles the one-time "do I have a stored
 * refresh token?" silent login on hard refresh.
 */
import { lazy, Suspense, useEffect, useState } from 'react'
import { createBrowserRouter, RouterProvider, Navigate } from 'react-router-dom'
import { ProtectedRoute } from '@/components/shared/ProtectedRoute'
import { useAuthStore } from '@/store/auth.store'
import { REFRESH_TOKEN_KEY, PERMISSIONS } from '@/lib/constants'
import { authApi } from '@/api/auth.api'

// ── Eager-loaded ──────────────────────────────────────────────────────────
import LoginPage from '@/pages/LoginPage'

// ── Lazy-loaded ───────────────────────────────────────────────────────────
const AppLayout = lazy(() => import('@/components/layout/AppLayout'))
const DashboardHomePage = lazy(() => import('@/pages/DashboardHomePage'))
const TripsListPage = lazy(() => import('@/pages/TripsListPage'))
const TripDetailPage = lazy(() => import('@/pages/TripDetailPage'))
const RequestsPage = lazy(() => import('@/pages/RequestsPage'))
const IncidentsPage = lazy(() => import('@/pages/IncidentsPage'))
const ReportsPage = lazy(() => import('@/pages/ReportsPage'))
const UsersPage = lazy(() => import('@/pages/UsersPage'))
const StopsPage = lazy(() => import('@/pages/StopsPage'))
const RoutesPage = lazy(() => import('@/pages/RoutesPage'))
const BusesPage = lazy(() => import('@/pages/BusesPage'))
const AuditLogsPage = lazy(() => import('@/pages/AuditLogsPage'))
const SettingsPage = lazy(() => import('@/pages/SettingsPage'))
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'))
const ForbiddenPage = lazy(() => import('@/pages/ForbiddenPage'))

// ── Loading fallback ──────────────────────────────────────────────────────
function PageLoader() {
  return (
    <div className="flex h-screen w-full items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
    </div>
  )
}

// ── Router ────────────────────────────────────────────────────────────────
const router = createBrowserRouter(
  [
    {
      path: '/login',
      element: <LoginPage />,
    },
    {
      // All protected routes share the shell layout
      element: <ProtectedRoute />,
      children: [
        {
          element: (
            <Suspense fallback={<PageLoader />}>
              <AppLayout />
            </Suspense>
          ),
          children: [
            { index: true, element: <Navigate to="/dashboard" replace /> },
            {
              path: 'dashboard',
              element: (
                <Suspense fallback={<PageLoader />}>
                  <DashboardHomePage />
                </Suspense>
              ),
            },
            {
              path: 'trips',
              element: <ProtectedRoute permissionKey={[PERMISSIONS.ViewLiveMap, PERMISSIONS.ScheduleTrips]} />,
              children: [
                {
                  index: true,
                  element: (
                    <Suspense fallback={<PageLoader />}>
                      <TripsListPage />
                    </Suspense>
                  ),
                },
                {
                  path: ':id',
                  element: (
                    <Suspense fallback={<PageLoader />}>
                      <TripDetailPage />
                    </Suspense>
                  ),
                },
              ],
            },
            {
              path: 'requests',
              element: <ProtectedRoute permissionKey={PERMISSIONS.ApproveRequests} />,
              children: [
                {
                  index: true,
                  element: (
                    <Suspense fallback={<PageLoader />}>
                      <RequestsPage />
                    </Suspense>
                  ),
                },
              ],
            },
            {
              path: 'incidents',
              element: <ProtectedRoute permissionKey={PERMISSIONS.HandleIncidents} />,
              children: [
                {
                  index: true,
                  element: (
                    <Suspense fallback={<PageLoader />}>
                      <IncidentsPage />
                    </Suspense>
                  ),
                },
              ],
            },
            {
              path: 'reports',
              element: <ProtectedRoute permissionKey={PERMISSIONS.ViewReports} />,
              children: [
                {
                  index: true,
                  element: (
                    <Suspense fallback={<PageLoader />}>
                      <ReportsPage />
                    </Suspense>
                  ),
                },
              ],
            },
            {
              path: 'users',
              element: <ProtectedRoute permissionKey={PERMISSIONS.ManageUsers} />,
              children: [
                {
                  index: true,
                  element: (
                    <Suspense fallback={<PageLoader />}>
                      <UsersPage />
                    </Suspense>
                  ),
                },
              ],
            },
            {
              path: 'network/stops',
              element: <ProtectedRoute permissionKey={PERMISSIONS.ManageRoutes} />,
              children: [
                {
                  index: true,
                  element: (
                    <Suspense fallback={<PageLoader />}>
                      <StopsPage />
                    </Suspense>
                  ),
                },
              ],
            },
            {
              path: 'network/routes',
              element: <ProtectedRoute permissionKey={PERMISSIONS.ManageRoutes} />,
              children: [
                {
                  index: true,
                  element: (
                    <Suspense fallback={<PageLoader />}>
                      <RoutesPage />
                    </Suspense>
                  ),
                },
              ],
            },
            {
              path: 'network/buses',
              element: <ProtectedRoute permissionKey={PERMISSIONS.ManageBuses} />,
              children: [
                {
                  index: true,
                  element: (
                    <Suspense fallback={<PageLoader />}>
                      <BusesPage />
                    </Suspense>
                  ),
                },
              ],
            },
            {
              path: 'audit-logs',
              // Backend gate is [RequirePermission(ViewAuditLogs)], not
              // SuperAdmin-only (AuditLogsController.cs) — an Admin granted
              // ViewAuditLogs should get in.
              element: <ProtectedRoute permissionKey={PERMISSIONS.ViewAuditLogs} />,
              children: [
                {
                  index: true,
                  element: (
                    <Suspense fallback={<PageLoader />}>
                      <AuditLogsPage />
                    </Suspense>
                  ),
                },
              ],
            },
            {
              path: 'settings',
              element: <ProtectedRoute role="SuperAdmin" />,
              children: [
                {
                  index: true,
                  element: (
                    <Suspense fallback={<PageLoader />}>
                      <SettingsPage />
                    </Suspense>
                  ),
                },
              ],
            },
          ],
        },
      ],
    },
    {
      path: '/403',
      element: (
        <Suspense fallback={<PageLoader />}>
          <ForbiddenPage />
        </Suspense>
      ),
    },
    {
      path: '*',
      element: (
        <Suspense fallback={<PageLoader />}>
          <NotFoundPage />
        </Suspense>
      ),
    },
  ],
  { future: { v7_startTransition: true, v7_relativeSplatPath: true } },
)

// ── AppBootstrap ──────────────────────────────────────────────────────────
/**
 * Attempts a silent refresh on hard reload if a refresh token is in storage.
 * Renders children only after the check resolves (prevents flash of login page).
 */
function AppBootstrap({ children }: { children: React.ReactNode }) {
  const { setTokens, clearAuth, accessToken } = useAuthStore()
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (accessToken) {
      setReady(true)
      return
    }
    const rt = localStorage.getItem(REFRESH_TOKEN_KEY)
    if (!rt) {
      setReady(true)
      return
    }
    authApi
      .refresh({ refreshToken: rt })
      .then((data) => setTokens(data.accessToken, data.refreshToken, data.user))
      .catch(() => clearAuth())
      .finally(() => setReady(true))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (!ready) return <PageLoader />
  return <>{children}</>
}

// ── Root export ───────────────────────────────────────────────────────────
export function AppRouter() {
  return (
    <AppBootstrap>
      {/* v7_startTransition belongs on RouterProvider; the rest go on createBrowserRouter */}
      <RouterProvider router={router} future={{ v7_startTransition: true }} />
    </AppBootstrap>
  )
}
