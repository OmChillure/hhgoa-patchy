import type { CSSProperties, ReactElement } from 'react'

// Same wall of glowing columns as the website hero (website/src/components/BarWall.tsx).
const barFill =
  'linear-gradient(to bottom, rgba(3,3,4,0) 0%, rgba(14,36,110,0.55) 28%, #1d4ed8 58%, #60a5fa 78%, #e0efff 90%, #3b82f6 96%, rgba(29,78,216,0.2) 100%)'
const barShade =
  'linear-gradient(to right, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0) 35%, rgba(255,255,255,0.10) 55%, rgba(0,0,0,0.5) 100%)'

/** `className` must position it (`absolute …`) and give it a height. */
export function BarWall({ barCount = 24, dip = 100, className = '' }: { barCount?: number; dip?: number; className?: string }): ReactElement {
  const bars = Array.from({ length: barCount }, (_, index) => {
    const distanceFromCenter = Math.abs(index / (barCount - 1) - 0.5) * 2
    return { offset: (1 - distanceFromCenter ** 1.6) * dip - dip, delay: -(index * 0.27) }
  })

  return (
    <div aria-hidden="true" className={`pointer-events-none overflow-hidden ${className}`}>
      <div className="absolute inset-0 flex gap-[3px] px-[3px]">
        {bars.map((bar, index) => (
          <div
            key={index}
            className="h-full flex-1 animate-bar-drift rounded-b-[3px]"
            style={{ '--bar-offset': `${bar.offset}px`, animationDelay: `${bar.delay}s`, background: `${barShade}, ${barFill}` } as CSSProperties}
          />
        ))}
      </div>
      <div className="absolute inset-x-0 top-0 h-2/5 bg-gradient-to-b from-ink to-transparent" />
    </div>
  )
}
