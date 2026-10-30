import { useCallback, useEffect, useRef, useState, type FormEvent, type MouseEvent, type ReactElement } from 'react'
import type { SelectionRect } from '../../../shared/patchy-api'
import type { VoiceStatus } from '../../../shared/voice'
import { recordingToWav } from '../voice/to-wav'
import { useMicRecorder } from '../voice/useMicRecorder'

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

/** Long monologues are cut off here and sent as they are. */
const MAX_LISTENING_MS = 2 * 60 * 1000

/** Four bars that move with the microphone level while Patchy listens. */
function LevelBars({ level }: { level: number }): ReactElement {
  return (
    <span className="flex h-6 w-6 shrink-0 items-center justify-center gap-[3px]" aria-hidden="true">
      {[0.55, 1, 0.8, 0.45].map((weight, index) => (
        <span
          key={index}
          className="w-[3px] rounded-full bg-blue-400 transition-[height] duration-75"
          style={{ height: `${Math.max(4, Math.min(22, 4 + level * 26 * weight))}px` }}
        />
      ))}
    </span>
  )
}

function SendIcon(): ReactElement {
  return (
    <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 19V5M5 12l7-7 7 7" />
    </svg>
  )
}

function MicIcon(): ReactElement {
  return (
    <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </svg>
  )
}

/**
 * Full-screen ask layer. Type a question in the box at the top, or first mark an area: drag a box, or
 * double-click to start one and click again to finish it. The mic button dictates: what you say is written into
 * the box, where you can edit it, then Send (or Enter) asks.
 */
export function Popup(): ReactElement {
  const [question, setQuestion] = useState('')
  const [selection, setSelection] = useState<SelectionRect | null>(null)
  const [boxStart, setBoxStart] = useState<Point | null>(null)
  const [boxEnd, setBoxEnd] = useState<Point | null>(null)
  /** After a double-click the box follows the mouse until the next click. */
  const [isFinishingDoubleClickBox, setIsFinishingDoubleClickBox] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const mic = useMicRecorder()
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus | null>(null)
  const [isTranscribing, setIsTranscribing] = useState(false)
  const [voiceError, setVoiceError] = useState<string | null>(null)
  // Bumped whenever the box is closed or reopened, so a late transcription can't ask the wrong question.
  const askGeneration = useRef(0)

  const startListening = useCallback(async (): Promise<void> => {
    setVoiceError(null)
    try {
      await mic.start()
    } catch (error) {
      setVoiceError(error instanceof Error ? error.message : String(error))
    }
  }, [mic.start])

  const finishListening = useCallback(async (): Promise<void> => {
    const myGeneration = askGeneration.current
    const recording = await mic.finish()
    if (!recording) {
      setVoiceError("Didn't hear anything. Try again, or type your question.")
      return
    }
    setIsTranscribing(true)
    try {
      const result = await window.patchy.transcribe(await recordingToWav(recording))
      if (myGeneration !== askGeneration.current) return
      if (!result.ok) return setVoiceError(result.error)
      if (!result.text) return setVoiceError("Didn't catch that. Try again, or type your question.")
      // Added after anything already typed or dictated, so a question can be built up in pieces.
      setQuestion((current) => (current.trim() ? `${current.trimEnd()} ${result.text}` : result.text))
    } catch (error) {
      setVoiceError(`Couldn't process the recording: ${error instanceof Error ? error.message : String(error)}`)
    } finally {
      setIsTranscribing(false)
      requestAnimationFrame(() => {
        const input = inputRef.current
        input?.focus()
        input?.setSelectionRange(input.value.length, input.value.length)
      })
    }
  }, [mic.finish])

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
      askGeneration.current++
      setQuestion('')
      setSelection(null)
      setVoiceError(null)
      cancelBoxInProgress()
      inputRef.current?.focus()
      window.patchy
        .getVoiceStatus()
        .then(setVoiceStatus)
        // Main is older than this window (dev hot reload swaps renderers only): say so instead of hiding the mic.
        .catch(() => setVoiceStatus({ available: false, needsRestart: true }))
    }
    // The box hides when it loses focus; never keep the microphone running behind it.
    const stopForHiddenBox = (): void => {
      askGeneration.current++
      mic.cancel()
    }
    window.addEventListener('focus', resetForNewQuestion)
    window.addEventListener('blur', stopForHiddenBox)
    resetForNewQuestion()
    return () => {
      window.removeEventListener('focus', resetForNewQuestion)
      window.removeEventListener('blur', stopForHiddenBox)
    }
  }, [mic.cancel])

  // Esc backs out one level: listening -> box in progress -> selection -> close.
  useEffect(() => {
    const onKeyDown = (keyEvent: KeyboardEvent): void => {
      if (keyEvent.key !== 'Escape') return
      if (mic.isRecording) mic.cancel()
      else if (boxStart) cancelBoxInProgress()
      else if (selection) setSelection(null)
      else void window.patchy.closeAskPopup()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [boxStart, selection, mic.isRecording, mic.cancel])

  // Ctrl+Space again: stop listening and write what was said, or close the box.
  useEffect(
    () =>
      window.patchy.onAskPopupHotkey(() => {
        if (mic.isRecording) void finishListening()
        else if (!isTranscribing) void window.patchy.closeAskPopup()
      }),
    [mic.isRecording, isTranscribing, finishListening]
  )

  useEffect(() => {
    if (!mic.isRecording) return
    const timer = window.setTimeout(() => void finishListening(), MAX_LISTENING_MS)
    return () => window.clearTimeout(timer)
  }, [mic.isRecording, finishListening])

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
    if (isTranscribing) return
    if (mic.isRecording) {
      void finishListening() // Enter while listening: write it into the box first, so it can be checked
      return
    }
    if (!question.trim() && !selection) return
    void window.patchy.submitAskPopup(question, selection)
  }

  function toggleListening(): void {
    if (!voiceStatus?.available) {
      setVoiceError(
        voiceStatus?.needsRestart
          ? 'Voice needs a restart: quit Patchy and start it again.'
          : 'Voice is off: add GROQ_API_KEY (or WISPR_API_KEY) to .env, then restart Patchy.'
      )
      return
    }
    if (mic.isRecording) void finishListening()
    else void startListening()
    inputRef.current?.focus()
  }

  function hint(): string {
    if (isTranscribing) return 'Writing down what you said…'
    if (mic.isRecording) return 'Listening · click the mic, Enter or Ctrl+Space when done · Esc to cancel'
    if (boxStart) return isFinishingDoubleClickBox ? 'Click to finish the box · Esc to cancel' : 'Release to finish the box'
    if (question.trim()) return 'Edit if you like · Enter or Send to ask · mic to add more'
    if (selection) return 'Type or use the mic · Enter to ask · drag again to reselect · Esc to clear'
    return 'Type or use the mic · drag or double-click to select an area · Esc to close'
  }

  const boxInProgress = boxStart && boxEnd ? rectBetween(boxStart, boxEnd) : null

  return (
    <div
      className="fixed inset-0 cursor-crosshair bg-black/10 select-none"
      onMouseDown={onLayerMouseDown}
      onMouseMove={onLayerMouseMove}
      onMouseUp={onLayerMouseUp}
      onDoubleClick={onLayerDoubleClick}
    >
      {selection && (
        <div
          className="pointer-events-none absolute rounded-md border-2 border-dashed border-blue-400 bg-blue-500/10 shadow-[0_0_30px_rgba(59,130,246,0.35)]"
          style={{ left: selection.x, top: selection.y, width: selection.width, height: selection.height }}
        >
          <span className="absolute -top-7 left-0 rounded-md bg-blue-500 px-2 py-0.5 text-xs font-medium whitespace-nowrap text-white">
            Selected area
          </span>
        </div>
      )}

      {boxInProgress && (
        <div
          className="pointer-events-none absolute rounded-md border-2 border-blue-400 bg-blue-500/10"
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
          className="flex h-[60px] w-full items-center gap-2 rounded-full bg-[#0b0b0e]/90 pl-5 pr-3 shadow-[0_30px_80px_-10px_rgba(0,0,0,0.7),0_0_60px_-20px_rgba(59,130,246,0.6)] ring-1 ring-white/10 backdrop-blur-xl"
        >
          {mic.isRecording ? (
            <LevelBars level={mic.level} />
          ) : isTranscribing ? (
            <span className="size-5 shrink-0 animate-spin rounded-full border-2 border-blue-500/25 border-t-blue-400" aria-hidden="true" />
          ) : (
            <svg viewBox="0 0 24 24" className="size-6 shrink-0" aria-hidden="true">
              <path
                d="M4 2.5 L4 19.5 L8.6 15.2 L11.6 21.6 L14.6 20.2 L11.7 14 L18 13.6 Z"
                fill="#7c3aed"
                stroke="white"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
            </svg>
          )}
          <input
            ref={inputRef}
            value={question}
            onChange={(inputEvent) => setQuestion(inputEvent.target.value)}
            disabled={isTranscribing}
            placeholder={
              isTranscribing
                ? 'Writing down what you said…'
                : mic.isRecording
                  ? 'Listening… speak your question'
                  : selection
                    ? 'Ask about the selected area… (Enter to explain it)'
                    : 'Ask about your screen…'
            }
            className="h-full flex-1 bg-transparent text-[15px] text-white outline-none placeholder:text-zinc-500 disabled:opacity-60"
          />
          <button
            type="button"
            onClick={toggleListening}
            disabled={isTranscribing}
            title={
              !voiceStatus?.available
                ? 'Voice is off'
                : mic.isRecording
                  ? 'Stop and write what you said'
                  : `Speak instead of typing (${voiceStatus.providerName})`
            }
            className={`flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition ${
              mic.isRecording
                ? 'bg-blue-500 text-white shadow-[0_0_20px_rgba(59,130,246,0.7)]'
                : voiceStatus?.available
                  ? 'text-zinc-300 hover:bg-white/10 hover:text-white'
                  : 'text-zinc-600 hover:bg-white/5 hover:text-zinc-400'
            } disabled:opacity-40`}
          >
            <MicIcon />
          </button>
          <button
            type="submit"
            disabled={isTranscribing || mic.isRecording || (!question.trim() && !selection)}
            title="Ask Patchy (Enter)"
            className="-mr-2 flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white text-black shadow-[0_0_20px_rgba(255,255,255,0.15)] transition hover:bg-zinc-200 disabled:cursor-default disabled:bg-white/10 disabled:text-zinc-500 disabled:shadow-none"
          >
            <SendIcon />
          </button>
        </form>
        {voiceError ? (
          <p className="mx-auto mt-3 w-fit max-w-full rounded-full border border-rose-500/30 bg-black/80 px-3 py-1 text-center text-xs text-rose-200 backdrop-blur">
            {voiceError}
          </p>
        ) : (
          <p className="mx-auto mt-3 w-fit rounded-full bg-black/70 px-3 py-1 text-center text-xs text-zinc-300 backdrop-blur">{hint()}</p>
        )}
      </div>
    </div>
  )
}
