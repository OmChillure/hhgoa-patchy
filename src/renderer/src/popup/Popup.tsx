import { useEffect, useRef, useState, type FormEvent, type MouseEvent, type ReactElement } from 'react'
import type { SelectionRect } from '../../../shared/patchy-api'

type Point = { x: number; y: number }

/** Smaller drags are treated as clicks, not boxes. */
const MIN_SELECTION_SIZE = 8

function rectBetween(start: Point, end: Point): SelectionRect {
  return {
    x: Math.min(start.x, end.x),
    y: Math.min(start.y, end.y),
    width: Math.abs(end.x - start.x),
    height: Math.abs(end.y - start.y)
  }
}

function isBigEnough(rect: SelectionRect): boolean {
  return rect.width >= MIN_SELECTION_SIZE && rect.height >= MIN_SELECTION_SIZE
}

function pointOf(mouseEvent: MouseEvent): Point {
  return { x: mouseEvent.clientX, y: mouseEvent.clientY }
}

/**
 * Full-screen ask layer. Type a question in the box at the top, or first mark an area: drag a box, or
 * double-click to start one and click again to finish it.
 */
export function Popup(): ReactElement {
  const [question, setQuestion] = useState('')
  const [selection, setSelection] = useState<SelectionRect | null>(null)
  const [boxStart, setBoxStart] = useState<Point | null>(null)
  const [boxEnd, setBoxEnd] = useState<Point | null>(null)
  /** After a double-click the box follows the mouse until the next click. */
  const [isFinishingDoubleClickBox, setIsFinishingDoubleClickBox] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  function cancelBoxInProgress(): void {
    setBoxStart(null)
    setBoxEnd(null)
    setIsFinishingDoubleClickBox(false)
  }

  function finishBox(start: Point, end: Point): void {
    const rect = rectBetween(start, end)
    if (isBigEnough(rect)) setSelection(rect)
    cancelBoxInProgress()
    inputRef.current?.focus()
  }

  // The window is reused: every time it's shown, start fresh with the cursor in the box.
  useEffect(() => {
    const resetForNewQuestion = (): void => {
      setQuestion('')
      setSelection(null)
      cancelBoxInProgress()
      inputRef.current?.focus()
    }
    window.addEventListener('focus', resetForNewQuestion)
    resetForNewQuestion()
    return () => window.removeEventListener('focus', resetForNewQuestion)
  }, [])

  // Esc backs out one level: box in progress -> selection -> close.
  useEffect(() => {
    const onKeyDown = (keyEvent: KeyboardEvent): void => {
      if (keyEvent.key !== 'Escape') return
      if (boxStart) cancelBoxInProgress()
      else if (selection) setSelection(null)
      else void window.patchy.closeAskPopup()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [boxStart, selection])

  function onLayerMouseDown(mouseEvent: MouseEvent): void {
    if (mouseEvent.button !== 0) return
    mouseEvent.preventDefault() // keep typing focus in the question box
    const point = pointOf(mouseEvent)
    if (isFinishingDoubleClickBox && boxStart) {
      finishBox(boxStart, point)
      return
    }
    setBoxStart(point)
    setBoxEnd(point)
  }

  function onLayerMouseMove(mouseEvent: MouseEvent): void {
    if (boxStart) setBoxEnd(pointOf(mouseEvent))
  }

  function onLayerMouseUp(mouseEvent: MouseEvent): void {
    if (!boxStart || isFinishingDoubleClickBox) return
    const rect = rectBetween(boxStart, pointOf(mouseEvent))
    if (isBigEnough(rect)) finishBox(boxStart, pointOf(mouseEvent))
    else cancelBoxInProgress() // just a click; a double-click starts a box below
  }

  function onLayerDoubleClick(mouseEvent: MouseEvent): void {
    const point = pointOf(mouseEvent)
    setBoxStart(point)
    setBoxEnd(point)
    setIsFinishingDoubleClickBox(true)
  }

  function submit(formEvent: FormEvent): void {
    formEvent.preventDefault()
    if (!question.trim() && !selection) return
    void window.patchy.submitAskPopup(question, selection)
  }

  const boxInProgress = boxStart && boxEnd ? rectBetween(boxStart, boxEnd) : null

  return (
    <div
      className="fixed inset-0 cursor-crosshair bg-black/5 select-none"
      onMouseDown={onLayerMouseDown}
      onMouseMove={onLayerMouseMove}
      onMouseUp={onLayerMouseUp}
      onDoubleClick={onLayerDoubleClick}
    >
      {selection && (
        <div
          className="pointer-events-none absolute rounded-md border-2 border-dashed border-violet-600 bg-violet-500/10"
          style={{ left: selection.x, top: selection.y, width: selection.width, height: selection.height }}
        >
          <span className="absolute -top-7 left-0 rounded-md bg-violet-600 px-2 py-0.5 text-xs font-medium whitespace-nowrap text-white">
            Selected area
          </span>
        </div>
      )}

      {boxInProgress && (
        <div
          className="pointer-events-none absolute rounded-md border-2 border-violet-500 bg-violet-500/10"
          style={{ left: boxInProgress.x, top: boxInProgress.y, width: boxInProgress.width, height: boxInProgress.height }}
        />
      )}

      <div
        className="absolute top-[18%] left-1/2 w-[640px] max-w-[calc(100%-32px)] -translate-x-1/2 cursor-default"
        // Clicks on the question box shouldn't start a selection.
        onMouseDown={(mouseEvent) => mouseEvent.stopPropagation()}
        onDoubleClick={(mouseEvent) => mouseEvent.stopPropagation()}
      >
        <form
          onSubmit={submit}
          className="flex h-[60px] w-full items-center gap-3 rounded-2xl bg-white px-4 shadow-xl ring-1 ring-zinc-200"
        >
          <svg viewBox="0 0 24 24" className="size-6 shrink-0" aria-hidden="true">
            <path
              d="M4 2.5 L4 19.5 L8.6 15.2 L11.6 21.6 L14.6 20.2 L11.7 14 L18 13.6 Z"
              fill="#7c3aed"
              stroke="white"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </svg>
          <input
            ref={inputRef}
            value={question}
            onChange={(inputEvent) => setQuestion(inputEvent.target.value)}
            placeholder={selection ? 'Ask about the selected area… (Enter to explain it)' : 'Ask about your screen…'}
            className="h-full flex-1 bg-transparent text-[15px] text-zinc-900 outline-none placeholder:text-zinc-400"
          />
        </form>
        <p className="mt-2 text-center text-xs font-medium text-zinc-700 [text-shadow:0_1px_2px_rgba(255,255,255,0.9)]">
          {boxStart
            ? isFinishingDoubleClickBox
              ? 'Click to finish the box · Esc to cancel'
              : 'Release to finish the box'
            : selection
              ? 'Enter to ask · drag again to reselect · Esc to clear'
              : 'Drag or double-click to select an area · Enter to ask · Esc to close'}
        </p>
      </div>
    </div>
  )
}
