# mcvbus-dashboard

React admin dashboard for the MCV Smart Employee Bus Management System.

**Users:** Admin · SuperAdmin

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | React 18 + TypeScript |
| Build | Vite |
| Styling | Tailwind CSS + shadcn/ui |
| Data fetching | TanStack React Query |
| State | Zustand |
| HTTP | Axios |
| Routing | React Router v6 |
| Maps | MapLibre GL + react-map-gl |
| Real-time | @microsoft/signalr |
| Charts | Recharts |
| Forms | React Hook Form + Zod |
| Icons | Lucide React |

## Setup

```bash
npm install
npm run dev
```

## Environment

Copy `.env.example` to `.env.local` and fill in:

```
VITE_API_URL=http://localhost:5297/api/v1
VITE_HUB_URL=ws://localhost:5297/hubs/tracking
VITE_MAP_STYLE=https://demotiles.maplibre.org/style.json
```

## Project Structure

```
src/
  api/          # Axios client, interceptors, query functions
  features/     # Feature-based folders (auth, trips, incidents, …)
  components/   # Shared components (GlassCard, PagedTable, StatusChip, …)
  store/        # Zustand stores (auth.store, ui.store)
  hooks/        # Custom hooks (usePagination, usePermission, useRowVersion)
  types/        # TypeScript interfaces and enums
```

## Reference

- [API Documentation](../docs/API_Doc.md)
- [Implementation Tasks](../docs/Admin%20tasks%20%26%20standards%20to%20follow/Dashboard_Tasks.md)
- [React Standards](../docs/Admin%20tasks%20%26%20standards%20to%20follow/React_Standards.md)
