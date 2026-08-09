/**
 * Animated SVG background for the login page.
 * Renders subtle bus-route lines with moving dashes to suggest a transit map.
 * All animation is pure CSS — no JS timers, no canvas.
 */
export function AnimatedBackground() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* Radial gradient overlay — deeper at edges */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(245,158,11,0.06),rgba(0,0,0,0))]" />

      <svg
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <style>{`
          @keyframes dash-flow {
            to { stroke-dashoffset: -80; }
          }
          @keyframes dash-flow-slow {
            to { stroke-dashoffset: -120; }
          }
          @keyframes dot-pulse {
            0%, 100% { opacity: 0.3; r: 3; }
            50%       { opacity: 0.8; r: 4.5; }
          }
          .route-line {
            fill: none;
            stroke-linecap: round;
            animation: dash-flow 3s linear infinite;
          }
          .route-line-slow {
            fill: none;
            stroke-linecap: round;
            animation: dash-flow-slow 5s linear infinite;
          }
          .stop-dot {
            animation: dot-pulse 2.5s ease-in-out infinite;
          }
        `}</style>

        {/* Route 1 — diagonal from top-left */}
        <path
          className="route-line"
          d="M -60 120 L 200 120 L 280 200 L 560 200 L 640 280 L 900 280"
          stroke="rgba(245,158,11,0.18)"
          strokeWidth="1.5"
          strokeDasharray="12 8"
        />

        {/* Route 2 — wide horizontal */}
        <path
          className="route-line-slow"
          d="M -40 400 Q 360 380 720 420 T 1480 400"
          stroke="rgba(245,158,11,0.12)"
          strokeWidth="1.5"
          strokeDasharray="16 10"
        />

        {/* Route 3 — from bottom right, upward */}
        <path
          className="route-line"
          d="M 1500 700 L 1200 700 L 1120 620 L 900 620 L 820 540 L 600 540"
          stroke="rgba(245,158,11,0.15)"
          strokeWidth="1.5"
          strokeDasharray="12 8"
          style={{ animationDirection: 'reverse', animationDuration: '4s' }}
        />

        {/* Route 4 — vertical with curve */}
        <path
          className="route-line-slow"
          d="M 1100 -20 L 1100 160 L 1020 240 L 1020 480 L 1100 560 L 1100 700"
          stroke="rgba(245,158,11,0.10)"
          strokeWidth="1.5"
          strokeDasharray="10 12"
        />

        {/* Route 5 — lower diagonal */}
        <path
          className="route-line"
          d="M 200 920 L 200 740 L 280 660 L 500 660 L 580 740 L 800 740"
          stroke="rgba(245,158,11,0.12)"
          strokeWidth="1.5"
          strokeDasharray="12 8"
          style={{ animationDuration: '3.5s' }}
        />

        {/* Intersection dots — stop markers */}
        {[
          [200, 120], [280, 200], [560, 200], [640, 280], [900, 280],
          [1020, 240], [1020, 480], [280, 660], [500, 660], [580, 740],
        ].map(([cx, cy], i) => (
          <circle
            key={i}
            cx={cx}
            cy={cy}
            r="3"
            fill="rgba(245,158,11,0.35)"
            className="stop-dot"
            style={{ animationDelay: `${i * 0.3}s` }}
          />
        ))}

        {/* Moving bus markers — small filled circles on route 1 */}
        <circle cx="0" cy="0" r="4" fill="rgba(245,158,11,0.55)">
          <animateMotion
            dur="8s"
            repeatCount="indefinite"
            path="M -60 120 L 200 120 L 280 200 L 560 200 L 640 280 L 900 280"
          />
        </circle>

        <circle cx="0" cy="0" r="4" fill="rgba(245,158,11,0.45)">
          <animateMotion
            dur="12s"
            repeatCount="indefinite"
            begin="-4s"
            path="M 1500 700 L 1200 700 L 1120 620 L 900 620 L 820 540 L 600 540"
          />
        </circle>

        <circle cx="0" cy="0" r="3.5" fill="rgba(245,158,11,0.40)">
          <animateMotion
            dur="10s"
            repeatCount="indefinite"
            begin="-2s"
            path="M -40 400 Q 360 380 720 420 T 1480 400"
          />
        </circle>
      </svg>
    </div>
  )
}
