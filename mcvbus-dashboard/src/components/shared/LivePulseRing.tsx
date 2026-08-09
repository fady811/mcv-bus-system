import { cn } from '@/lib/utils'

interface LivePulseRingProps {
  /** Colour of the pulsing ring and inner dot */
  colour?: 'green' | 'amber' | 'red' | 'grey'
  /** Size of the outer ring container in px. Dot is half that. */
  size?: number
  className?: string
}

const colourMap = {
  green: { ring: 'border-green-500',  dot: 'bg-green-500',  animation: 'animate-pulse-ring-green' },
  amber: { ring: 'border-amber-500',  dot: 'bg-amber-500',  animation: 'animate-pulse-ring-amber' },
  red:   { ring: 'border-red-500',    dot: 'bg-red-500',    animation: 'animate-pulse-ring-red'   },
  grey:  { ring: 'border-zinc-500',   dot: 'bg-zinc-500',   animation: '' },
} as const

/**
 * Animated ring used on map markers and live-status indicators.
 * Colour semantics: green = on-time, amber = slight delay / stale warning,
 * red = incident / significant delay, grey = signal lost.
 *
 * The pulse-ring keyframe is defined in tailwind.config.ts.
 */
export function LivePulseRing({ colour = 'green', size = 32, className }: LivePulseRingProps) {
  const { ring, dot, animation } = colourMap[colour]
  const dotSize = Math.round(size / 2)

  return (
    <span
      className={cn('relative inline-flex items-center justify-center', className)}
      style={{ width: size, height: size }}
    >
      {/* Outer pulsing ring */}
      <span
        className={cn(
          'absolute inset-0 rounded-full border-2 opacity-60',
          ring,
          animation,
        )}
      />
      {/* Inner solid dot */}
      <span
        className={cn('rounded-full', dot)}
        style={{ width: dotSize, height: dotSize }}
      />
    </span>
  )
}
