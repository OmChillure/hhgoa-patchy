import type { OverlayPoint, OverlayShape } from '../shared/drawing'
import type { ScreenCapture } from './capture'
import type { ReplyShape } from './reply-schema'

const DEFAULT_CIRCLE_RADIUS = 40
const MIN_CIRCLE_RADIUS = 14

export type CoordinateMapping = { scaleX: number; scaleY: number; maxX: number; maxY: number }

/** Screenshot pixels -> overlay CSS pixels. The overlay covers exactly the captured display. */
export function mappingFor(capture: Pick<ScreenCapture, 'width' | 'height' | 'displayBounds'>): CoordinateMapping {
  return {
    scaleX: capture.displayBounds.width / capture.width,
    scaleY: capture.displayBounds.height / capture.height,
    maxX: capture.displayBounds.width,
    maxY: capture.displayBounds.height
  }
}

export function toOverlayPoint([x, y]: [number, number], mapping: CoordinateMapping): OverlayPoint {
  const clamp = (value: number, max: number): number => Math.min(Math.max(value, 0), max)
  return { x: clamp(x * mapping.scaleX, mapping.maxX), y: clamp(y * mapping.scaleY, mapping.maxY) }
}

export function toOverlayShape(shape: ReplyShape, id: string, mapping: CoordinateMapping): OverlayShape {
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
export function focusPointOf(shapes: OverlayShape[]): OverlayPoint | undefined {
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
