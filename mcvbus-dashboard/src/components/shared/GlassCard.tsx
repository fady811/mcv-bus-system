import { cn } from '@/lib/utils'

/**
 * Glass-morphism card — the base visual building block of the dashboard.
 * Uses semantic CSS variables so it works in both light and dark modes.
 *
 * @param glow - Optional coloured glow ring for alert states.
 *               Use 'red' for incidents, 'amber' for stale trips, 'green' for on-time.
 */
interface GlassCardProps {
  children: React.ReactNode
  className?: string
  glow?: 'none' | 'green' | 'amber' | 'red' | 'blue'
  onClick?: () => void
  as?: React.ElementType
}

const glowClasses = {
  none:  '',
  green: 'ring-1 ring-green-500/40 shadow-[0_0_16px_rgba(34,197,94,0.15)]',
  amber: 'ring-1 ring-amber-500/40 shadow-[0_0_16px_rgba(245,158,11,0.15)]',
  red:   'ring-1 ring-red-500/40   shadow-[0_0_16px_rgba(239,68,68,0.15)]',
  blue:  'ring-1 ring-blue-500/40  shadow-[0_0_16px_rgba(59,130,246,0.15)]',
} as const

export function GlassCard({
  children,
  className,
  glow = 'none',
  onClick,
  as: Tag = 'div',
}: GlassCardProps) {
  return (
    <Tag
      onClick={onClick}
      className={cn(
        'bg-card/60 backdrop-blur-md border border-border rounded-2xl',
        glowClasses[glow],
        onClick && 'cursor-pointer transition-all duration-200 hover:bg-accent/50 hover:border-border',
        className,
      )}
    >
      {children}
    </Tag>
  )
}
