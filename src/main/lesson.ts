import { globalShortcut } from 'electron'
import type { OverlayShape } from '../shared/drawing'
import { clearDrawing, pinOverlayToDisplay, setBuddyState, showLessonStep, speakingDurationMs } from './buddy'
import type { ScreenCapture } from './capture'
import { logInfo } from './events'
import { focusPointOf, mappingFor, toOverlayShape } from './lesson-coords'
import type { PatchyReply } from './reply-schema'

export { focusPointOf, mappingFor, toOverlayPoint, toOverlayShape, type CoordinateMapping } from './lesson-coords'

const STOP_LESSON_KEY = 'Escape'

/** Bumped whenever a lesson starts or stops, so a running lesson notices it was replaced. */
let lessonGeneration = 0
let stopKeyRegistered = false

function waitMs(durationMs: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, durationMs))
}

function registerStopKey(): void {
  if (stopKeyRegistered) return
  // Only held during a lesson, so Esc goes back to other apps the rest of the time.
  stopKeyRegistered = globalShortcut.register(STOP_LESSON_KEY, () => {
    stopLesson()
    setBuddyState('idle')
  })
}

function unregisterStopKey(): void {
  if (!stopKeyRegistered) return
  globalShortcut.unregister(STOP_LESSON_KEY)
  stopKeyRegistered = false
}

/** Clears any drawings and cancels a lesson that's still playing. */
export function stopLesson(): void {
  lessonGeneration++
  unregisterStopKey()
  clearDrawing()
}

/**
 * Plays a drawing lesson: each step draws its shapes, moves the buddy to point at them and shows the
 * step's sentence, then waits about as long as reading it takes. Ends with the reply's takeaway.
 */
export async function playLesson(reply: PatchyReply, capture: ScreenCapture): Promise<void> {
  stopLesson()
  const generation = lessonGeneration
  const isStillCurrent = (): boolean => generation === lessonGeneration
  const mapping = mappingFor(capture)

  pinOverlayToDisplay(capture.displayBounds)
  registerStopKey()
  logInfo(`Drawing a ${reply.steps.length}-step lesson`, { steps: reply.steps.map((step) => step.say) })

  const drawnShapes: OverlayShape[] = []
  for (const [stepIndex, step] of reply.steps.entries()) {
    if (!isStillCurrent()) return
    const stepShapes = step.shapes.map((shape, shapeIndex) =>
      toOverlayShape(shape, `${generation}-${stepIndex}-${shapeIndex}`, mapping)
    )
    // Pointers only move the buddy; everything else stays drawn for the rest of the lesson.
    drawnShapes.push(...stepShapes.filter((shape) => shape.kind !== 'pointer'))
    showLessonStep(step.say, { shapes: [...drawnShapes], focus: focusPointOf(stepShapes) })
    await waitMs(speakingDurationMs(step.say))
  }

  if (!isStillCurrent()) return
  // The takeaway, with the buddy back beside the cursor and the drawings still visible.
  showLessonStep(reply.say, { shapes: [...drawnShapes] })
  await waitMs(speakingDurationMs(reply.say))

  if (!isStillCurrent()) return
  stopLesson()
  setBuddyState('idle')
}
