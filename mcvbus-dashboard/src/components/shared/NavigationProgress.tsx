/**
 * NavigationProgress — thin top-of-viewport progress bar shown during
 * React Router navigations (page transitions, lazy chunk loads, data fetches).
 *
 * Uses useNavigation() from react-router-dom which is available because the
 * app uses a Data Router (createBrowserRouter). The hook returns
 * navigation.state === 'loading' the moment a link is clicked and holds it
 * until the new page has committed to the DOM.
 *
 * Animation strategy:
 *   - On 'loading': instantly appear at ~5% width, animate to ~85% over 8 s
 *     (slow enough that it never reaches the end before real completion).
 *   - On 'idle' after a load: snap to 100%, then fade out in 200 ms.
 *
 * No external library needed — pure CSS keyframes via inline styles.
 */
import { useEffect, useRef, useState } from 'react'
import { useNavigation } from 'react-router-dom'

type BarState = 'hidden' | 'loading' | 'completing'

export function NavigationProgress() {
  const navigation = useNavigation()
  const [barState, setBarState] = useState<BarState>('hidden')
  const completeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (navigation.state === 'loading') {
      // Cancel any in-flight completion
      if (completeTimer.current) clearTimeout(completeTimer.current)
      setBarState('loading')
    } else {
      // State returned to 'idle' — snap bar to 100% and fade out
      if (barState === 'loading') {
        setBarState('completing')
        completeTimer.current = setTimeout(() => setBarState('hidden'), 400)
      }
    }

    return () => {
      if (completeTimer.current) clearTimeout(completeTimer.current)
    }
  }, [navigation.state]) // eslint-disable-line react-hooks/exhaustive-deps

  if (barState === 'hidden') return null

  const style: React.CSSProperties =
    barState === 'loading'
      ? {
          // Grow from 5% → 85% over 8 s; easing makes it feel fast then settle
          width: '85%',
          transition: 'width 8s cubic-bezier(0.1, 0.5, 0.5, 1)',
        }
      : {
          // Snap to 100%, then CSS opacity transition handles the fade
          width: '100%',
          transition: 'width 0.15s ease-out',
        }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[9999] h-[2px]"
    >
      {/* Track */}
      <div className="h-full w-full bg-transparent" />
      {/* Bar */}
      <div
        className="absolute left-0 top-0 h-full bg-primary"
        style={{
          ...style,
          // Start at 5% on the very first frame
          minWidth: '5%',
          opacity: barState === 'completing' ? 0 : 1,
          // Fade out after width snaps to 100%
          ...(barState === 'completing'
            ? { transition: 'width 0.15s ease-out, opacity 0.25s ease 0.15s' }
            : {}),
        }}
      />
    </div>
  )
}
