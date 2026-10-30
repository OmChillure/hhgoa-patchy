import { globalShortcut, screen, type Rectangle } from 'electron'
import type { OverlayPoint, OverlayShape } from '../shared/drawing'
import {
  clearDrawing,
  getBuddyUpdate,
  pinOverlayToDisplay,
  setBuddyState,
  setDrawingOffset,
  showDoneButton,
  showLessonStep,
  speakingDurationMs
} from './buddy'
import type { ScreenCapture } from './capture'
import { startDrawingTracker } from './drawing-tracker'
import { logInfo } from './events'
import type { PatchyReply, ReplyShape, ReplyStep } from './reply-schema'

const DEFAULT_CIRCLE_RADIUS = 40
const MIN_CIRCLE_RADIUS = 14
const STOP_LESSON_KEY = 'Escape'

/** Room the buddy and its speech bubble take up, masked out when tracking scrolling. */
const BUDDY_AREA_WIDTH = 380
const BUDDY_AREA_HEIGHT = 240
/** Guide mode: an average frame difference this big means the user did something (a dialog or new page appeared)... */
const GUIDE_CHANGE_THRESHOLD = 5
/** ...or this share of pixels changed: a menu or dropdown opening. Hover highlights and typed text stay below it. */
const GUIDE_CHANGED_PIXEL_SHARE = 0.004

/** Bumped whenever a lesson starts or stops, so a running lesson notices it was replaced. */
let lessonGeneration = 0
let stopKeyRegistered = false
let stopScrollTracking: (() => void) | null = null

/** What's on screen for the current lesson, so scroll tracking can mask it and move it. */
let drawnShapes: OverlayShape[] = []
let currentFocus: OverlayPoint | undefined
let scrollOffset: OverlayPoint = { x: 0, y: 0 }

function shapeBounds(shape: OverlayShape): Rectangle {
  const radius = shape.radius ?? 0
  const xs = shape.points.map((point) => point.x)
  const ys = shape.points.map((point) => point.y)
  const left = Math.min(...xs) - radius
  const right = Math.max(...xs) + radius
  const top = Math.min(...ys) - radius
  const bottom = Math.max(...ys) + radius
  // The label pill sits above the shape and can stick out to the right.
  const labelAbove = shape.text ? 32 : 0
  const labelRight = shape.text ? 160 : 0
  return { x: left, y: top - labelAbove, width: right - left + labelRight, height: bottom - top + labelAbove }
}

/** Everything Patchy painted, in overlay coordinates: shapes, plus the buddy and bubble near the focus or cursor. */
function paintedAreas(displayBounds: Rectangle): Rectangle[] {
  const areas = drawnShapes.map((shape) => {
    const bounds = shapeBounds(shape)
    return { ...bounds, x: bounds.x + scrollOffset.x, y: bounds.y + scrollOffset.y }
  })
  const cursor = screen.getCursorScreenPoint()
  const buddyAnchor = currentFocus
    ? { x: currentFocus.x + scrollOffset.x, y: currentFocus.y + scrollOffset.y }
    : { x: cursor.x - displayBounds.x, y: cursor.y - displayBounds.y }
  areas.push({ x: buddyAnchor.x - BUDDY_AREA_WIDTH, y: buddyAnchor.y - BUDDY_AREA_HEIGHT, width: BUDDY_AREA_WIDTH * 2, height: BUDDY_AREA_HEIGHT * 2 })
  return areas
}

function clearOnContentChange(): void {
  logInfo('Screen changed under the drawings, so they were cleared')
  stopLesson()
  setBuddyState('idle')
}

function startScrollTracking(
  displayBounds: Rectangle,
  onContentChanged: () => void = clearOnContentChange,
  sensitivity: { contentChangedThreshold?: number; changedPixelShare?: number } = {}
): void {
  // Each capture on Wayland opens the system share picker, so drawings only follow scrolling elsewhere.
  if (getBuddyUpdate().mode !== 'follow') return
  stopScrollTracking = startDrawingTracker({
    displayBounds,
    getPaintedAreas: () => paintedAreas(displayBounds),
    onShift: (dx, dy) => {
      scrollOffset = { x: scrollOffset.x + dx, y: scrollOffset.y + dy }
      setDrawingOffset({ ...scrollOffset })
    },
    onContentChanged,
    ...sensitivity
  })
}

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

/** Changes whenever drawings are replaced or cleared (Esc, a new question, a new step). */
export function getLessonGeneration(): number {
  return lessonGeneration
}

/**
 * Guide mode: shows one step and keeps it up until the user acts. Scrolling still moves the drawings; when the
 * screen really changes (a click opened something), `onScreenChanged` runs once. Esc clears it like any lesson.
 * Watching needs the follow mode's frame captures, so on Wayland only Ctrl+Space moves the guide on.
 */
export function showGuideStep(step: ReplyStep, capture: ScreenCapture, text: string, onScreenChanged: () => void): void {
  stopLesson()
  const generation = lessonGeneration
  const mapping = mappingFor(capture)
  pinOverlayToDisplay(capture.displayBounds)
  registerStopKey()

  const shapes = step.shapes.map((shape, shapeIndex) => toOverlayShape(shape, `guide-${generation}-${shapeIndex}`, mapping))
  drawnShapes = shapes.filter((shape) => shape.kind !== 'pointer')
  currentFocus = focusPointOf(shapes)
  showLessonStep(text, { shapes: drawnShapes, focus: currentFocus, offset: { ...scrollOffset } })
  showDoneButton()

  startScrollTracking(
    capture.displayBounds,
    () => {
      if (generation !== lessonGeneration) return
      stopScrollTracking?.()
      stopScrollTracking = null
      onScreenChanged()
    },
    { contentChangedThreshold: GUIDE_CHANGE_THRESHOLD, changedPixelShare: GUIDE_CHANGED_PIXEL_SHARE }
  )
}

/** Clears any drawings and cancels a lesson that's still playing. */
export function stopLesson(): void {
  lessonGeneration++
  unregisterStopKey()
  stopScrollTracking?.()
  stopScrollTracking = null
  drawnShapes = []
  currentFocus = undefined
  scrollOffset = { x: 0, y: 0 }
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
  startScrollTracking(capture.displayBounds)
  logInfo(`Drawing a ${reply.steps.length}-step lesson`, { steps: reply.steps.map((step) => step.say) })

  for (const [stepIndex, step] of reply.steps.entries()) {
    if (!isStillCurrent()) return
    const stepShapes = step.shapes.map((shape, shapeIndex) =>
      toOverlayShape(shape, `${generation}-${stepIndex}-${shapeIndex}`, mapping)
    )
    // Pointers only move the buddy; everything else stays drawn for the rest of the lesson.
    // Shapes keep the screenshot's coordinates; the scroll offset moves the whole layer.
    drawnShapes = [...drawnShapes, ...stepShapes.filter((shape) => shape.kind !== 'pointer')]
    currentFocus = focusPointOf(stepShapes)
    showLessonStep(step.say, { shapes: drawnShapes, focus: currentFocus, offset: { ...scrollOffset } })
    await waitMs(speakingDurationMs(step.say))
  }

  if (!isStillCurrent()) return
  // The takeaway, with the buddy back beside the cursor and the drawings still visible.
  currentFocus = undefined
  showLessonStep(reply.say, { shapes: drawnShapes, offset: { ...scrollOffset } })
  await waitMs(speakingDurationMs(reply.say))

  if (!isStillCurrent()) return
  stopLesson()
  setBuddyState('idle')
}
