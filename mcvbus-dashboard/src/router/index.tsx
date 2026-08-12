/**
 * All routes declared upfront. Pages are lazy-loaded so the initial bundle
 * stays small — only the login page loads eagerly since it's always first.
 *
 * AppBootstrap wraps the tree and handles the one-time "do I have a stored
 * refresh token?" silent login on hard refresh.
 */
import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { createBrowserRouter, RouterProvider, Navigate } from 'react-router-dom'
import { ProtectedRoute } from '@/components/shared/ProtectedRoute'
import { PageErrorBoundary } from '@/components/shared/PageErrorBoundary'
import { useAuthStore } from '@/store/auth.store'
import { REFRESH_TOKEN_KEY, PERMISSIONS } from '@/lib/constants'
import { authApi } from '@/api/auth.api'

// ── Eager-loaded ──────────────────────────────────────────────────────────
import LoginPage from '@/pages/LoginPage'

// ── Lazy-loaded ───────────────────────────────────────────────────────────
const AppLayout = lazy(() => import('@/components/layout/AppLayout'))
const DashboardHomePage = lazy(() => import('@/pages/DashboardPage'))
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
const JobsPage = lazy(() => import('@/pages/JobsPage'))
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'))
const ForbiddenPage = lazy(() => import('@/pages/ForbiddenPage'))

// ── Helper: wrap a page element in Suspense + PageErrorBoundary ───────────
function Page({ children }: { children: ReactNode }) {
  return (
    <PageErrorBoundary>
      <Suspense fallback={<PageLoader />}>{children}</Suspense>
    </PageErrorBoundary>
  )
}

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
            <Page>
              <AppLayout />
            </Page>
          ),
          children: [
            { index: true, element: <Navigate to="/dashboard" replace /> },
            {
              path: 'dashboard',
              element: <Page><DashboardHomePage /></Page>,
            },
            {
              path: 'trips',
              element: <ProtectedRoute permissionKey={[PERMISSIONS.ViewLiveMap, PERMISSIONS.ScheduleTrips]} />,
              children: [
                { index: true, element: <Page><TripsListPage /></Page> },
                { path: ':id', element: <Page><TripDetailPage /></Page> },
              ],
            },
            {
              path: 'requests',
              element: <ProtectedRoute permissionKey={PERMISSIONS.ApproveRequests} />,
              children: [
                { index: true, element: <Page><RequestsPage /></Page> },
              ],
            },
            {
              path: 'incidents',
              element: <ProtectedRoute permissionKey={PERMISSIONS.HandleIncidents} />,
              children: [
                { index: true, element: <Page><IncidentsPage /></Page> },
              ],
            },
            {
              path: 'reports',
              element: <ProtectedRoute permissionKey={PERMISSIONS.ViewReports} />,
              children: [
                { index: true, element: <Page><ReportsPage /></Page> },
              ],
            },
            {
              path: 'users',
              element: <ProtectedRoute permissionKey={PERMISSIONS.ManageUsers} />,
              children: [
                { index: true, element: <Page><UsersPage /></Page> },
              ],
            },
            {
              path: 'network/stops',
              element: <ProtectedRoute permissionKey={PERMISSIONS.ManageRoutes} />,
              children: [
                { index: true, element: <Page><StopsPage /></Page> },
              ],
            },
            {
              path: 'network/routes',
              element: <ProtectedRoute permissionKey={PERMISSIONS.ManageRoutes} />,
              children: [
                { index: true, element: <Page><RoutesPage /></Page> },
              ],
            },
            {
              path: 'network/buses',
              element: <ProtectedRoute permissionKey={PERMISSIONS.ManageBuses} />,
              children: [
                { index: true, element: <Page><BusesPage /></Page> },
              ],
            },
            {
              path: 'audit-logs',
              // Backend gate is [RequirePermission(ViewAuditLogs)], not
              // SuperAdmin-only (AuditLogsController.cs) — an Admin granted
              // ViewAuditLogs should get in.
              element: <ProtectedRoute permissionKey={PERMISSIONS.ViewAuditLogs} />,
              children: [
                { index: true, element: <Page><AuditLogsPage /></Page> },
              ],
            },
            {
              path: 'settings',
              element: <ProtectedRoute role="SuperAdmin" />,
              children: [
                { index: true, element: <Page><SettingsPage /></Page> },
              ],
            },
            {
              path: 'jobs',
              element: <ProtectedRoute permissionKey={PERMISSIONS.ViewReports} />,
              children: [
                { index: true, element: <Page><JobsPage /></Page> },
              ],
            },
          ],
        },
      ],
    },
    {
      path: '/403',
      element: <Page><ForbiddenPage /></Page>,
    },
    {
      path: '*',
      element: <Page><NotFoundPage /></Page>,
    },
  ],
  { future: { v7_relativeSplatPath: true } },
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
      {/*
       * v7_startTransition deliberately removed.
       *
       * When enabled, React wraps every navigation in startTransition, which
       * tells the renderer "keep the current screen visible until the next tree
       * is ready". With Suspense boundaries on every page this means React holds
       * the OLD page on screen until the new page's lazy chunk has loaded AND its
       * Suspense has settled — making it look like the UI is frozen.
       *
       * Without the flag, React commits the navigation synchronously: the old page
       * unmounts immediately, the Suspense fallback (PageLoader spinner) appears
       * for the ~50 ms it takes to download a cached chunk, and then the page mounts
       * and shows its own isLoading skeleton while the API call resolves.
       * That is the desired UX: instant unmount → skeleton → real data.
       */}
      <RouterProvider router={router} />
    </AppBootstrap>
  )
}
