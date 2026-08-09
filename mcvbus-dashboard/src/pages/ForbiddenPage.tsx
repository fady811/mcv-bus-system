import { Link } from 'react-router-dom'

export default function ForbiddenPage() {
  return (
    <div className="flex h-screen flex-col items-center justify-center gap-4 bg-background">
      <p className="text-6xl font-bold text-muted-foreground/30">403</p>
      <h1 className="text-2xl font-semibold">Access denied</h1>
      <p className="text-sm text-muted-foreground">
        You don't have permission to view this page.
      </p>
      <Link to="/dashboard" className="text-sm text-primary underline-offset-4 hover:underline">
        Back to dashboard
      </Link>
    </div>
  )
}
