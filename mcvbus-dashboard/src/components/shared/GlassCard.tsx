import { cn } from '@/lib/utils'

/**
 * Glass-morphism card — the base visual building block of the dashboard.
 *
 * @param glow - Optional colored glow ring for alert states.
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
  none: '',
  green: 'ring-1 ring-green-500/40 shadow-[0_0_16px_rgba(34,197,94,0.15)]',
  amber: 'ring-1 ring-amber-500/40 shadow-[0_0_16px_rgba(245,158,11,0.15)]',
  red: 'ring-1 ring-red-500/40 shadow-[0_0_16px_rgba(239,68,68,0.15)]',
  blue: 'ring-1 ring-blue-500/40 shadow-[0_0_16px_rgba(59,130,246,0.15)]',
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
        'bg-white/5 backdrop-blur-md border border-white/10 rounded-2xl',
        glowClasses[glow],
        onClick && 'cursor-pointer transition-all duration-200 hover:bg-white/8 hover:border-white/20',
        className,
      )}
    >
      {children}
    </Tag>
  )
}
