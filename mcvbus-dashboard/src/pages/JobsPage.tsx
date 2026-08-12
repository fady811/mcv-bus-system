/**
 * Phase 12 — Health / Background Jobs
 *
 * Permission: ViewReports (SuperAdmin has all implicitly)
 * Shows GET /health/jobs status for each Hangfire background job,
 * plus a direct link to the Hangfire dashboard at /jobs.
 */
import { useQuery } from '@tanstack/react-query'
import { formatDistanceToNow } from 'date-fns'
import {
  CheckCircle2,
  XCircle,
  RefreshCw,
  ExternalLink,
  Activity,
} from 'lucide-react'
import { GlassCard } from '@/components/shared/GlassCard'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { apiClient } from '@/api/client'
import { API, API_URL } from '@/lib/constants'
import type { JobStatus } from '@/types/api.types'
import { cn } from '@/lib/utils'

// Hangfire is mounted at /jobs relative to the API origin
const HANGFIRE_URL = `${API_URL.replace('/api/v1', '')}/jobs`

export default function JobsPage() {
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['health', 'jobs'],
    queryFn: () =>
      apiClient.get<JobStatus[]>(API.HEALTH_JOBS).then((r) => r.data),
    refetchInterval: 60_000, // auto-refresh every minute
  })

  return (
    <div className="flex flex-col gap-6 p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Background Jobs</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Hangfire job health — auto-refreshes every minute
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            className="gap-2"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            <RefreshCw className={cn('h-3.5 w-3.5', isFetching && 'animate-spin')} />
            Refresh
          </Button>
          <a href={HANGFIRE_URL} target="_blank" rel="noopener noreferrer">
            <Button variant="secondary" size="sm" className="gap-2">
              <ExternalLink className="h-3.5 w-3.5" />
              Open Hangfire
            </Button>
          </a>
        </div>
      </div>

      {/* Job cards */}
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <GlassCard key={i} className="p-5 space-y-3">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-3 w-3/4" />
              <Skeleton className="h-3 w-1/3" />
            </GlassCard>
          ))}
        </div>
      ) : error ? (
        <GlassCard className="p-8 text-center">
          <XCircle className="mx-auto mb-3 h-8 w-8 text-destructive" />
          <p className="text-sm font-medium text-foreground">Failed to load job status</p>
          <p className="mt-1 text-xs text-muted-foreground">
            The /health/jobs endpoint may not yet be available.
          </p>
          <Button size="sm" variant="outline" className="mt-4 gap-2" onClick={() => refetch()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Try again
          </Button>
        </GlassCard>
      ) : !data?.length ? (
        <GlassCard className="p-8 text-center">
          <Activity className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">No job records found</p>
        </GlassCard>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((job) => (
            <JobCard key={job.jobName} job={job} />
          ))}
        </div>
      )}
    </div>
  )
}

// ── Job card ──────────────────────────────────────────────────────────────

function JobCard({ job }: { job: JobStatus }) {
  const lastRun = job.lastRunAt ? new Date(job.lastRunAt) : null

  return (
    <GlassCard
      className={cn(
        'flex flex-col gap-3 p-5',
        job.succeeded ? 'border-green-500/20' : 'border-destructive/30',
      )}
    >
      {/* Status icon + name */}
      <div className="flex items-start gap-3">
        <div
          className={cn(
            'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full',
            job.succeeded ? 'bg-green-500/10' : 'bg-destructive/10',
          )}
        >
          {job.succeeded ? (
            <CheckCircle2 className="h-4 w-4 text-green-500" />
          ) : (
            <XCircle className="h-4 w-4 text-destructive" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className="truncate text-sm font-medium text-foreground">{job.jobName}</p>
          <span
            className={cn(
              'inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium',
              job.succeeded
                ? 'bg-green-500/10 text-green-600 dark:text-green-400'
                : 'bg-destructive/10 text-destructive',
            )}
          >
            {job.succeeded ? 'Success' : 'Failed'}
          </span>
        </div>
      </div>

      {/* Message */}
      {job.message && (
        <p className="text-xs text-muted-foreground line-clamp-2">{job.message}</p>
      )}

      {/* Last run */}
      <p className="text-[11px] text-muted-foreground/60">
        {lastRun
          ? `Last run ${formatDistanceToNow(lastRun, { addSuffix: true })}`
          : 'Never run'}
      </p>
    </GlassCard>
  )
}
