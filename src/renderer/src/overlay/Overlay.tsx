import { useEffect, useRef, useState, type ReactElement } from 'react'
import type { BuddyState, BuddyUpdate, OverlayRect } from '../../../shared/buddy'
import { DrawingLayer } from './DrawingLayer'

/** Where the buddy sits relative to the cursor tip: just below and to the right, like a companion. */
const CURSOR_OFFSET_X = 18
const CURSOR_OFFSET_Y = 20
/** The buddy's own arrow tip inside its 24px box, so it can point exactly at a spot. */
const ARROW_TIP_X = 4
const ARROW_TIP_Y = 2.5
/** Distance from the bottom-right corner in docked mode. */
const DOCKED_MARGIN = 56
/** Fraction of the remaining distance covered each frame; lower is floatier. */
const FOLLOW_EASING = 0.28
const POINTING_EASING = 0.12
const BUBBLE_ROOM_PX = 360

/** A purple mouse pointer with a white outline, so it reads as a second cursor next to the real one. */
function BuddyCursor({ state }: { state: BuddyState }): ReactElement {
  return (
    <div className="relative size-6">
      {state === 'listening' && <span className="absolute -top-2 -left-2 size-6 animate-ping rounded-full bg-violet-400/50" />}
      <svg viewBox="0 0 24 24" className="size-6 drop-shadow-[0_2px_4px_rgba(76,29,149,0.45)]" aria-hidden="true">
        <path
          d="M4 2.5 L4 19.5 L8.6 15.2 L11.6 21.6 L14.6 20.2 L11.7 14 L18 13.6 Z"
          fill="#7c3aed"
          stroke="white"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
      {state === 'thinking' && (
        <span className="absolute top-4 left-4 size-3.5 animate-spin rounded-full border-2 border-violet-200 border-t-violet-600 bg-white/80" />
      )}
    </div>
  )
}

export function Overlay(): ReactElement {
  const [update, setUpdate] = useState<BuddyUpdate>({ state: 'idle', mode: 'follow', hidden: false })
  const latestUpdate = useRef(update)
  const buddyElementRef = useRef<HTMLDivElement>(null)
  const cursorTarget = useRef({ x: -100, y: -100 })
  const drawnPosition = useRef({ x: -100, y: -100 })
  const doneButtonRef = useRef<HTMLButtonElement>(null)
  const reportedDoneRect = useRef<OverlayRect | null>(null)

  useEffect(() => {
    latestUpdate.current = update
  }, [update])

  useEffect(() => {
    void window.patchy.getBuddyUpdate().then(setUpdate)
    const stopUpdates = window.patchy.onBuddyUpdate(setUpdate)
    const stopCursor = window.patchy.onBuddyCursor((position) => {
      cursorTarget.current = { x: position.x + CURSOR_OFFSET_X, y: position.y + CURSOR_OFFSET_Y }
    })
    return () => {
      stopUpdates()
      stopCursor()
    }
  }, [])

  /**
   * The overlay ignores the mouse, so main makes it clickable only while the cursor is over the Done button.
   * The bubble eases around with the buddy, so its spot is re-sent whenever it moves.
   */
  function reportDoneButton(): void {
    const button = doneButtonRef.current
    const box = button?.getBoundingClientRect()
    const rect = box && box.width > 0 ? { x: Math.round(box.x), y: Math.round(box.y), width: Math.round(box.width), height: Math.round(box.height) } : null
    const previous = reportedDoneRect.current
    const unchanged =
      rect === previous ||
      (rect && previous && rect.x === previous.x && rect.y === previous.y && rect.width === previous.width && rect.height === previous.height)
    if (unchanged) return
    reportedDoneRect.current = rect
    void window.patchy.reportDoneButton(rect)
  }

  // Every frame: pick where the buddy should be (lesson focus > cursor > docked corner), ease toward
  // it, and write straight to the DOM so 60fps movement never re-renders React.
  useEffect(() => {
    let animationFrameId = 0

    const step = (): void => {
      const { mode, drawing } = latestUpdate.current
      const focus = drawing?.focus
      const offset = drawing?.offset ?? { x: 0, y: 0 }
      const target = focus
        ? { x: focus.x + offset.x - ARROW_TIP_X, y: focus.y + offset.y - ARROW_TIP_Y }
        : mode === 'docked'
          ? { x: window.innerWidth - DOCKED_MARGIN, y: window.innerHeight - DOCKED_MARGIN }
          : cursorTarget.current
      const easing = focus ? POINTING_EASING : FOLLOW_EASING

      const drawn = drawnPosition.current
      if (drawn.x < 0 && drawn.y < 0) Object.assign(drawn, target) // first frame: no fly-in from the corner
      drawn.x += (target.x - drawn.x) * easing
      drawn.y += (target.y - drawn.y) * easing

      const element = buddyElementRef.current
      if (element) {
        element.style.transform = `translate(${drawn.x}px, ${drawn.y}px)`
        // Flip the speech bubble when it would run off the right or bottom edge.
        element.dataset.side = drawn.x > window.innerWidth - BUBBLE_ROOM_PX ? 'left' : 'right'
        element.dataset.vertical = drawn.y > window.innerHeight - 200 ? 'up' : 'down'
      }
      reportDoneButton()
      animationFrameId = requestAnimationFrame(step)
    }

    animationFrameId = requestAnimationFrame(step)
    return () => cancelAnimationFrame(animationFrameId)
  }, [])

  const showBubble = update.state === 'speaking' && Boolean(update.text)

  return (
    // Hidden as a whole (buddy and drawings) while a screenshot is taken.
    <div className={update.hidden ? 'invisible' : 'visible'}>
      <DrawingLayer drawing={update.drawing} />

      <div ref={buddyElementRef} className="group fixed top-0 left-0 will-change-transform">
        <BuddyCursor state={update.state} />

        {showBubble && (
          <div
            className="absolute w-max max-w-[320px] rounded-2xl bg-white px-4 py-3 text-[13px] leading-relaxed text-zinc-800 shadow-xl ring-1 ring-zinc-200/80
              group-data-[side=left]:right-7 group-data-[side=right]:left-7
              group-data-[vertical=down]:top-2 group-data-[vertical=up]:bottom-2"
          >
            {update.text}
            {update.doneButton && (
              <div className="mt-2.5 flex items-center justify-between gap-3 border-t border-zinc-100 pt-2.5">
                <span className="text-[11px] text-zinc-400">or Ctrl+Space · Esc to stop</span>
                <button
                  ref={doneButtonRef}
                  type="button"
                  onClick={() => void window.patchy.guideNext()}
                  className="cursor-pointer rounded-full bg-zinc-900 px-3.5 py-1 text-xs font-medium text-white shadow-sm transition-colors hover:bg-violet-600"
                >
                  Done ✓
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
