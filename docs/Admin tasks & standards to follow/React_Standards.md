# React Admin Dashboard — Standards & Best Practices
## MCV Smart Bus System

---

## 1. Folder & File Naming

```
src/
├── api/                        # HTTP calls only — no business logic
│   ├── client.ts               # Axios instance + interceptors
│   ├── auth.api.ts
│   ├── trips.api.ts
│   └── ...
├── components/
│   ├── ui/                     # shadcn/ui generated — never edit manually
│   └── shared/                 # Reusable project components
│       ├── GlassCard.tsx
│       ├── StatusChip.tsx
│       └── ...
├── features/                   # Feature slices
│   ├── auth/
│   │   ├── LoginPage.tsx       # Page = route-level component
│   │   ├── LoginForm.tsx       # Form = sub-component
│   │   └── useLogin.ts         # Hook = logic extracted from component
│   ├── trips/
│   │   ├── TripsListPage.tsx
│   │   ├── TripDetailPage.tsx
│   │   ├── TripMap.tsx
│   │   └── useTrips.ts
│   └── ...
├── hooks/                      # Shared hooks (not feature-specific)
│   ├── usePermission.ts
│   ├── usePagination.ts
│   └── useRowVersion.ts
├── store/                      # Zustand stores
│   ├── auth.store.ts
│   └── ui.store.ts
├── types/
│   ├── api.types.ts            # Request/response interfaces
│   └── enums.ts                # TypeScript enums
├── lib/
│   ├── constants.ts            # Shared constants
│   ├── utils.ts                # Pure utility functions
│   └── queryClient.ts          # TanStack Query singleton
└── router/
    └── index.tsx
```

### Rules
- **PascalCase** for component files: `GlassCard.tsx` ✅ `glass-card.tsx` ❌
- **camelCase** for everything else: `useTrips.ts`, `auth.api.ts`, `auth.store.ts`
- Page components end with `Page`: `TripsListPage.tsx`
- Custom hooks start with `use`: `useTrips.ts`, `usePermission.ts`
- API modules end with `.api.ts`: `trips.api.ts`
- Store files end with `.store.ts`: `auth.store.ts`

---

## 2. Component & Variable Naming

### Components
```tsx
// ✅ PascalCase for all components
export function GlassCard({ children }: GlassCardProps) {}
export function TripStatusChip({ status }: Props) {}

// ❌ Wrong
export function glassCard() {}
export function trip_status_chip() {}
```

### Props Interfaces
```tsx
// ✅ Name matches component + Props suffix
interface GlassCardProps {
  children: React.ReactNode;
  className?: string;
  glow?: 'none' | 'blue' | 'amber' | 'red';
}

// ✅ For page-level props (usually minimal)
interface TripDetailPageProps {
  // usually empty — data comes from URL params + TanStack Query
}
```

### Variables & Functions
```tsx
// ✅ camelCase
const accessToken = '';
const tripId = 0;
function handleStartTrip() {}
async function fetchActiveTrip() {}

// ✅ Boolean: prefix is/has/can/should
const isLoading = false;
const hasPermission = true;
const canApprove = user.permissions.includes('ApproveRequests');

// ❌ Wrong
const AccessToken = '';
function HandleStartTrip() {}
const loading = false;
```

### Constants
```ts
// ✅ SCREAMING_SNAKE_CASE for true constants in constants.ts
export const MAX_BATCH_SIZE = 500;
export const LOCATION_INTERVAL_MS = 12_000;
export const REFRESH_TOKEN_KEY = 'mcvbus_rt';

// ✅ Object for grouped config
export const API_ENDPOINTS = {
  login: '/auth/login',
  refresh: '/auth/refresh',
} as const;
```

### Enums
```ts
// ✅ PascalCase enum, PascalCase values
export enum TripStatus {
  Scheduled = 0,
  InProgress = 1,
  Completed = 2,
  Cancelled = 3,
  Stale = 4,
}

export enum RequestType {
  RouteChange = 1,
  Absence = 2,
  LateArrival = 3,
  TemporaryStopChange = 4,
}
```

---

## 3. Component Structure

### Standard component order
```tsx
// 1. Imports (external → internal → types)
import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { GlassCard } from '@/components/shared/GlassCard';
import { tripsApi } from '@/api/trips.api';
import type { Trip } from '@/types/api.types';

// 2. Types/interfaces (local to this file)
interface TripCardProps {
  trip: Trip;
  onSelect: (id: number) => void;
}

// 3. Component (one per file)
export function TripCard({ trip, onSelect }: TripCardProps) {
  // 3a. Hooks first (no hooks after early returns)
  const { hasPermission } = usePermission();

  // 3b. Derived state
  const isDelayed = (trip.delayMinutes ?? 0) > 10;

  // 3c. Handlers
  function handleClick() {
    onSelect(trip.tripId);
  }

  // 3d. JSX last
  return (
    <GlassCard onClick={handleClick}>
      ...
    </GlassCard>
  );
}
```

### Page component pattern
```tsx
export function TripsListPage() {
  // URL-synced pagination
  const { page, pageSize, sortBy, sortDir } = usePagination();

  // Server state — TanStack Query
  const { data, isLoading, error } = useQuery({
    queryKey: ['trips', { page, pageSize, sortBy, sortDir }],
    queryFn: () => tripsApi.listTrips({ page, pageSize, sortBy, sortDir }),
  });

  // Loading state
  if (isLoading) return <TripTableSkeleton />;

  // Error state
  if (error) return <PageError message="Failed to load trips" onRetry={() => refetch()} />;

  // Empty state
  if (!data?.items.length) return <EmptyState message="No trips found" />;

  // Happy path
  return (
    <div>
      <PageHeader title="Trips" action={<ScheduleTripButton />} />
      <PagedTable data={data.items} ... />
    </div>
  );
}
```

---

## 4. API Layer Rules

```ts
// ✅ Thin API functions — only HTTP, no business logic
export const tripsApi = {
  listTrips: async (params: ListTripsParams): Promise<PagedResult<TripSummary>> => {
    const { data } = await client.get('/trips', { params });
    return data;
  },

  updateTrip: async (
    id: number,
    body: UpdateTripRequest,
    rowVersion: string,           // always required for PUT
  ): Promise<Trip> => {
    const { data } = await client.put(`/trips/${id}`, body, {
      headers: { 'If-Match': rowVersion },
    });
    return data;
  },

  startTrip: async (id: number, body: StartTripRequest): Promise<StartTripResponse> => {
    const { data } = await client.post(`/trips/${id}/start`, body, {
      headers: { 'Idempotency-Key': crypto.randomUUID() },
    });
    return data;
  },
};

// ❌ Don't add business logic to API files
export const tripsApi = {
  startTrip: async (id: number) => {
    if (!navigator.onLine) throw new Error('offline'); // ❌ business logic
    const response = await client.post(...);
    authStore.setLastTripId(id);                       // ❌ side effect
    return response;
  },
};
```

---

## 5. TanStack Query Rules

```ts
// ✅ Consistent query key structure — always array
queryKey: ['trips', { page, pageSize }]
queryKey: ['trips', tripId]
queryKey: ['trips', tripId, 'arrivals']
queryKey: ['requests', 'pending-count']

// ✅ Invalidate on mutation success
const mutation = useMutation({
  mutationFn: (id: number) => requestsApi.approve(id, { adminNote }, rowVersion),
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: ['requests'] });
    queryClient.invalidateQueries({ queryKey: ['requests', 'pending-count'] });
  },
});

// ✅ Direct cache update for low-latency SignalR events
// (avoids an extra HTTP round trip for ETA updates)
queryClient.setQueryData(
  ['trips', tripId, 'eta', stopId],
  (old: EtaResponse) => ({ ...old, etaMinutes: event.etaMinutes }),
);

// ❌ Never use refetchInterval on live data — use SignalR instead
useQuery({
  queryKey: ['trips', 'live'],
  queryFn: tripsApi.getLiveMap,
  refetchInterval: 5000, // ❌ banned — use SignalR LocationUpdated event
});
```

---

## 6. Comments & Documentation

```tsx
// ✅ Comment WHY, not WHAT
// Hysteresis: 1.2× exit threshold prevents repeated enter/leave
// events when the bus lingers on the geofence boundary
const exitRadius = stop.geofenceRadius * 1.2;

// ✅ Comment non-obvious business rules
// Access tokens expire in 5 minutes. The interceptor handles silent
// refresh on 401. A Promise lock prevents concurrent refresh races
// when multiple requests fail simultaneously.

// ✅ Comment deferred items clearly
// TODO: replace polling fallback with SignalR LocationUpdated once
// SignalRProvider is connected — Phase 6

// ❌ Don't comment the obvious
// Increment counter by 1
setCount(count + 1);
```

### JSDoc for shared components
```tsx
/**
 * Glass-morphism card — the base visual building block of the dashboard.
 *
 * @param glow - Optional colored glow ring for alert states.
 *               Use 'red' for incidents, 'amber' for stale trips.
 */
export function GlassCard({ children, glow = 'none', className }: GlassCardProps) {}
```

---

## 7. Error Handling

```tsx
// ✅ Handle API error codes explicitly
const mutation = useMutation({
  mutationFn: requestsApi.approve,
  onError: (error: AxiosError<ApiError>) => {
    const code = error.response?.data?.code;

    if (code === 'CONCURRENCY_CONFLICT') {
      // Show field-level diff from the 409 response
      setConflictDetail(error.response?.data?.conflict);
      return;
    }
    if (code === 'REQUEST_ALREADY_REVIEWED') {
      toast.error('This request was already reviewed by another admin.');
      return;
    }
    // Fallback
    toast.error(error.response?.data?.title ?? 'Something went wrong');
  },
});

// ✅ Error boundary per page — not for the whole app
// Each page has its own ErrorBoundary so one broken page
// doesn't take down the entire dashboard.
```

---

## 8. Zustand Store Rules

```ts
// ✅ Keep stores minimal — only state that crosses component trees
// auth.store.ts
interface AuthState {
  user: UserProfile | null;
  accessToken: string | null;    // memory only — never localStorage
  setTokens: (tokens: Tokens) => void;
  logout: () => void;
}

// ui.store.ts
interface UiState {
  alerts: DelayAlert[];
  pendingRequestCount: number;
  unreadNotifCount: number;
  addAlert: (alert: DelayAlert) => void;
  incrementPendingRequests: () => void;
}

// ✅ Access store outside React (e.g., in Axios interceptor)
const token = authStore.getState().accessToken;

// ❌ Don't store server data in Zustand — that's TanStack Query's job
interface AuthState {
  trips: Trip[];         // ❌ this belongs in TanStack Query cache
  users: User[];         // ❌ same
}
```

---

## 9. SignalR Rules

```ts
// ✅ JWT via accessTokenFactory — never Authorization header
new HubConnectionBuilder()
  .withUrl(HUB_URL, {
    accessTokenFactory: () => authStore.getState().accessToken ?? '',
  })
  .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
  .build();

// ✅ Re-subscribe after reconnect — server loses group membership on disconnect
connection.onreconnected(async () => {
  await connection.invoke('SubscribeToAdminFeed');
  // Fill the gap — SignalR does not replay missed events
  await queryClient.invalidateQueries({ queryKey: ['trips', 'live'] });
});

// ✅ Subscribe/unsubscribe per page
useEffect(() => {
  connection?.invoke('SubscribeToTrip', tripId);
  return () => {
    connection?.invoke('UnsubscribeFromTrip', tripId);
  };
}, [tripId, connection]);

// ❌ Never start SignalR before login
// ❌ Never share the connection object via prop drilling — use context
```

---

## 10. TypeScript Rules

```ts
// ✅ No any — ever
const data: unknown = response.data;      // use unknown, then narrow
const trip = data as Trip;                // acceptable after validation

// ❌
const data: any = response.data;

// ✅ Use discriminated unions for states
type RequestState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; data: Trip }
  | { status: 'error'; message: string };

// ✅ Type API responses — never infer from raw axios
const { data }: { data: PagedResult<TripSummary> } = await client.get('/trips');

// ✅ Use const assertions for static maps
const STATUS_LABELS = {
  [TripStatus.Scheduled]: 'Scheduled',
  [TripStatus.InProgress]: 'In Progress',
  [TripStatus.Completed]: 'Completed',
  [TripStatus.Cancelled]: 'Cancelled',
  [TripStatus.Stale]: 'Stale',
} as const;
```

---

## 11. Performance Rules

```tsx
// ✅ Memoize expensive computations
const delayedTrips = useMemo(
  () => trips.filter(t => (t.delayMinutes ?? 0) > 10),
  [trips],
);

// ✅ Stable callbacks for child components
const handleSelect = useCallback((id: number) => {
  navigate(`/trips/${id}`);
}, [navigate]);

// ✅ Lazy load heavy pages
const ReportsPage = lazy(() => import('@/features/reports/ReportsPage'));

// ❌ Don't re-create objects in JSX — breaks memoization
// Every render creates a new object → child always re-renders
<PagedTable columns={[{ key: 'id', header: 'ID' }]} />   // ❌

// ✅ Define outside the component or memoize
const COLUMNS: Column<Trip>[] = [{ key: 'id', header: 'ID' }];
<PagedTable columns={COLUMNS} />   // ✅
```

---

## 12. Do & Don't

| ✅ Do | ❌ Don't |
|---|---|
| One component per file | 500-line component files |
| Handle all documented error codes | Generic "Something went wrong" for everything |
| `If-Match` header on every PUT | Forget row version → user gets mysterious 409 |
| Invalidate queries on mutation success | Show stale data after an update |
| Loading + empty + error state for every list | Render nothing while loading |
| `useCallback` for handlers passed as props | Pass inline arrow functions to memoized children |
| Lazy-load heavy pages (Reports, Audit) | Bundle everything upfront |
| `as const` on static data | Leave types inferred as `string` |
| Comment business rules (If-Match, 5min token, hysteresis) | Comment what the code obviously does |
| `console.error` for real errors | `console.log` sprinkled everywhere |
