import type { CSSProperties, ReactElement } from 'react'

type BarWallProps = {
  barCount?: number
  /** How far (px) the middle bars sit below the edge bars: the depth of the curve. */
  dip?: number
  /** Must include positioning (`relative` or `absolute`) and a height. */
  className?: string
}

// Each bar: dark at the top, deepening blue, a bright white band near the bottom edge, then a blue rim.
const barFill =
  'linear-gradient(to bottom, rgba(3,3,4,0) 0%, rgba(14,36,110,0.55) 28%, #1d4ed8 58%, #60a5fa 78%, #e0efff 90%, #3b82f6 96%, rgba(29,78,216,0.2) 100%)'
// Side shading so each bar reads as a rounded glass column rather than a flat stripe.
const barShade =
  'linear-gradient(to right, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0) 35%, rgba(255,255,255,0.10) 55%, rgba(0,0,0,0.5) 100%)'

/** The hero's wall of glowing columns, curving down in the middle like a valley. */
export function BarWall({ barCount = 26, dip = 150, className = '' }: BarWallProps): ReactElement {
  const bars = Array.from({ length: barCount }, (_, index) => {
    const position = barCount === 1 ? 0.5 : index / (barCount - 1) // 0 at the left edge, 1 at the right
    const distanceFromCenter = Math.abs(position - 0.5) * 2 // 0 in the middle, 1 at the edges
    const offset = (1 - distanceFromCenter ** 1.6) * dip
    return { offset, delay: -(index * 0.27) }
  })

  return (
    <div aria-hidden="true" className={`pointer-events-none overflow-hidden ${className}`}>
      <div className="absolute inset-x-0 top-0 flex h-full gap-[3px] px-[3px]">
        {bars.map((bar, index) => (
          <div
            key={index}
            className="h-full flex-1 animate-bar-drift rounded-b-[3px] will-change-transform"
            style={
              {
                '--bar-offset': `${bar.offset - dip}px`,
                animationDelay: `${bar.delay}s`,
                background: `${barShade}, ${barFill}`
              } as CSSProperties
            }
          />
        ))}
      </div>
      {/* Light spilling onto the "floor" under the bars. */}
      <div className="absolute inset-x-[10%] bottom-0 h-1/3 translate-y-1/2 rounded-[100%] bg-blue-600/25 blur-3xl" />
      <div className="absolute inset-x-0 top-0 h-2/5 bg-gradient-to-b from-ink to-transparent" />
    </div>
  )
}
