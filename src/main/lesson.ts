import { globalShortcut } from 'electron'
import type { OverlayPoint, OverlayShape } from '../shared/drawing'
import { clearDrawing, pinOverlayToDisplay, setBuddyState, showLessonStep, speakingDurationMs } from './buddy'
import type { ScreenCapture } from './capture'
import { logInfo } from './events'
import type { PatchyReply, ReplyShape } from './reply-schema'

const DEFAULT_CIRCLE_RADIUS = 40
const MIN_CIRCLE_RADIUS = 14
const STOP_LESSON_KEY = 'Escape'

/** Bumped whenever a lesson starts or stops, so a running lesson notices it was replaced. */
let lessonGeneration = 0
let stopKeyRegistered = false

type CoordinateMapping = { scaleX: number; scaleY: number; maxX: number; maxY: number }

/** Screenshot pixels -> overlay CSS pixels. The overlay covers exactly the captured display. */
function mappingFor(capture: ScreenCapture): CoordinateMapping {
  return {
    scaleX: capture.displayBounds.width / capture.width,
    scaleY: capture.displayBounds.height / capture.height,
    maxX: capture.displayBounds.width,
    maxY: capture.displayBounds.height
  }
}

function toOverlayPoint([x, y]: [number, number], mapping: CoordinateMapping): OverlayPoint {
  const clamp = (value: number, max: number): number => Math.min(Math.max(value, 0), max)
  return { x: clamp(x * mapping.scaleX, mapping.maxX), y: clamp(y * mapping.scaleY, mapping.maxY) }
}

function toOverlayShape(shape: ReplyShape, id: string, mapping: CoordinateMapping): OverlayShape {
  const radius =
    shape.kind === 'circle'
      ? Math.max(MIN_CIRCLE_RADIUS, (shape.radius ?? DEFAULT_CIRCLE_RADIUS) * mapping.scaleX)
      : undefined
  return {
    id,
    kind: shape.kind,
    points: shape.points.map((point) => toOverlayPoint(point, mapping)),
    radius,
    text: shape.text ?? undefined,
    color: shape.color
  }
}

/** Where the buddy should point for a step: an explicit pointer, else the most telling spot of the first shape. */
function focusPointOf(shapes: OverlayShape[]): OverlayPoint | undefined {
  const pointer = shapes.find((shape) => shape.kind === 'pointer')
  if (pointer) return pointer.points[0]

  const firstShape = shapes[0]
  if (!firstShape) return undefined
  const [first, second] = firstShape.points
  switch (firstShape.kind) {
    case 'arrow':
      return firstShape.points.at(-1) // the arrow tip
    case 'box':
    case 'highlight':
    case 'line':
      return second ? { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 } : first
    default:
      return first
  }
}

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
