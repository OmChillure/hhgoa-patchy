export const SHAPE_KINDS = ['arrow', 'line', 'circle', 'box', 'highlight', 'label', 'pointer', 'path'] as const
export const SHAPE_COLORS = ['violet', 'green', 'red', 'yellow', 'blue', 'white'] as const

export type ShapeKind = (typeof SHAPE_KINDS)[number]
export type ShapeColor = (typeof SHAPE_COLORS)[number]

/** A point in overlay coordinates: CSS pixels from the overlay window's top-left corner. */
export type OverlayPoint = { x: number; y: number }

export type OverlayShape = {
  /** Stable across steps so already-drawn shapes don't animate again. */
  id: string
  kind: ShapeKind
  points: OverlayPoint[]
  radius?: number
  text?: string
  color: ShapeColor
}

export type OverlayDrawing = {
  shapes: OverlayShape[]
  /** Where the buddy points during this step; it goes back to the cursor when absent. */
  focus?: OverlayPoint
  /** How far the content under the drawing has scrolled since it was drawn; shapes and focus move with it. */
  offset?: OverlayPoint
}
