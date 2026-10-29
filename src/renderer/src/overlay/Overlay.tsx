import { useEffect, useRef, useState, type ReactElement } from 'react'
import type { BuddyState, BuddyUpdate } from '../../../shared/buddy'

/** Where the buddy sits relative to the cursor tip: just below and to the right, like a companion. */
const CURSOR_OFFSET_X = 18
const CURSOR_OFFSET_Y = 20
/** Fraction of the remaining distance covered each frame; lower is floatier. */
const FOLLOW_EASING = 0.28
const BUBBLE_ROOM_PX = 360

function BuddyDot({ state }: { state: BuddyState }): ReactElement {
  return (
    <div className="relative size-5">
      {state === 'thinking' && (
        <span className="absolute -inset-1.5 animate-spin rounded-full border-2 border-violet-200 border-t-violet-600" />
      )}
      {state === 'listening' && <span className="absolute -inset-2 animate-ping rounded-full bg-violet-400/50" />}
      <span className="absolute inset-0 rounded-full bg-violet-600 shadow-lg shadow-violet-600/40 ring-2 ring-white" />
      <span className="absolute top-[3px] right-[3px] size-1.5 rounded-full bg-white" />
    </div>
  )
}

export function Overlay(): ReactElement {
  const [update, setUpdate] = useState<BuddyUpdate>({ state: 'idle', mode: 'follow', hidden: false })
  const buddyElementRef = useRef<HTMLDivElement>(null)
  const targetPosition = useRef({ x: -100, y: -100 })
  const drawnPosition = useRef({ x: -100, y: -100 })

  useEffect(() => {
    void window.patchy.getBuddyUpdate().then(setUpdate)
    const stopUpdates = window.patchy.onBuddyUpdate(setUpdate)
    const stopCursor = window.patchy.onBuddyCursor((position) => {
      targetPosition.current = { x: position.x + CURSOR_OFFSET_X, y: position.y + CURSOR_OFFSET_Y }
    })
    return () => {
      stopUpdates()
      stopCursor()
    }
  }, [])

  // Eases toward the latest cursor sample every frame, writing straight to the DOM (no React re-render).
  useEffect(() => {
    if (update.mode !== 'follow') return
    let animationFrameId = 0

    const step = (): void => {
      const drawn = drawnPosition.current
      const target = targetPosition.current
      drawn.x += (target.x - drawn.x) * FOLLOW_EASING
      drawn.y += (target.y - drawn.y) * FOLLOW_EASING

      const element = buddyElementRef.current
      if (element) {
        element.style.transform = `translate(${drawn.x}px, ${drawn.y}px)`
        // Flip the speech bubble when it would run off the right or bottom edge.
        element.dataset.side = drawn.x > window.innerWidth - BUBBLE_ROOM_PX ? 'left' : 'right'
        element.dataset.vertical = drawn.y > window.innerHeight - 200 ? 'up' : 'down'
      }
      animationFrameId = requestAnimationFrame(step)
    }

    animationFrameId = requestAnimationFrame(step)
    return () => cancelAnimationFrame(animationFrameId)
  }, [update.mode])

  const isDocked = update.mode === 'docked'
  const showBubble = update.state === 'speaking' && Boolean(update.text)

  return (
    <div
      ref={buddyElementRef}
      // Docked: fixed in the bottom-right corner with the bubble opening up and to the left.
      data-side={isDocked ? 'left' : 'right'}
      data-vertical={isDocked ? 'up' : 'down'}
      className={`group fixed ${isDocked ? 'right-10 bottom-10' : 'top-0 left-0 will-change-transform'} ${
        update.hidden ? 'invisible' : 'visible'
      }`}
    >
      <BuddyDot state={update.state} />

      {showBubble && (
        <div
          className="absolute w-max max-w-[320px] rounded-2xl bg-white px-4 py-3 text-[13px] leading-relaxed text-zinc-800 shadow-xl ring-1 ring-zinc-200/80
            group-data-[side=left]:right-7 group-data-[side=right]:left-7
            group-data-[vertical=down]:top-2 group-data-[vertical=up]:bottom-2"
        >
          {update.text}
        </div>
      )}
    </div>
  )
}
