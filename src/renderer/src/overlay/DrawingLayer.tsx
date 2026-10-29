import type { ReactElement } from 'react'
import type { OverlayDrawing, OverlayPoint, OverlayShape, ShapeColor } from '../../../shared/drawing'

const STROKE_COLORS: Record<ShapeColor, string> = {
  violet: '#7c3aed',
  green: '#16a34a',
  red: '#e11d48',
  yellow: '#eab308',
  blue: '#2563eb',
  white: '#ffffff'
}

const STROKE_WIDTH = 4
/** A wider white stroke under every line so drawings stay readable on any background. */
const HALO_WIDTH = STROKE_WIDTH + 4

function arrowMarkerId(color: ShapeColor): string {
  return `patchy-arrowhead-${color}`
}

function rectFromCorners(first: OverlayPoint, second: OverlayPoint): { x: number; y: number; width: number; height: number } {
  return {
    x: Math.min(first.x, second.x),
    y: Math.min(first.y, second.y),
    width: Math.max(4, Math.abs(second.x - first.x)),
    height: Math.max(4, Math.abs(second.y - first.y))
  }
}

/**
 * Renders a stroke twice (white halo, then color). `pathLength={1}` normalises every shape's length
 * so one CSS animation draws any of them in, as if by hand.
 */
function StrokedShape({ shape }: { shape: OverlayShape }): ReactElement | null {
  const color = STROKE_COLORS[shape.color]
  const [first, second] = shape.points

  function render(stroke: string, strokeWidth: number, withMarker: boolean): ReactElement | null {
    const common = {
      stroke,
      strokeWidth,
      fill: 'none',
      strokeLinecap: 'round' as const,
      strokeLinejoin: 'round' as const,
      pathLength: 1,
      className: 'patchy-stroke'
    }
    switch (shape.kind) {
      case 'line':
      case 'arrow':
        if (!second) return null
        return (
          <line
            {...common}
            x1={first.x}
            y1={first.y}
            x2={second.x}
            y2={second.y}
            markerEnd={shape.kind === 'arrow' && withMarker ? `url(#${arrowMarkerId(shape.color)})` : undefined}
          />
        )
      case 'path':
        if (!second) return null
        return <polyline {...common} points={shape.points.map((point) => `${point.x},${point.y}`).join(' ')} />
      case 'circle':
        return <circle {...common} cx={first.x} cy={first.y} r={shape.radius ?? 40} />
      case 'box': {
        if (!second) return null
        return <rect {...common} {...rectFromCorners(first, second)} rx={10} />
      }
      default:
        return null
    }
  }

  return (
    <g>
      {render('white', HALO_WIDTH, false)}
      {render(color, STROKE_WIDTH, true)}
    </g>
  )
}

function Highlight({ shape }: { shape: OverlayShape }): ReactElement | null {
  const [first, second] = shape.points
  if (!second) return null
  const color = STROKE_COLORS[shape.color]
  return (
    <rect
      {...rectFromCorners(first, second)}
      rx={8}
      fill={color}
      fillOpacity={0.18}
      stroke={color}
      strokeOpacity={0.6}
      strokeWidth={2}
      className="patchy-fade"
    />
  )
}

/** Where a shape's text label goes: just above-left of boxes and circles, at the point for labels. */
function labelAnchor(shape: OverlayShape): OverlayPoint {
  const [first, second] = shape.points
  switch (shape.kind) {
    case 'circle':
      return { x: first.x - (shape.radius ?? 40), y: first.y - (shape.radius ?? 40) - 30 }
    case 'box':
    case 'highlight':
      return second ? { x: Math.min(first.x, second.x), y: Math.min(first.y, second.y) - 30 } : first
    case 'arrow':
    case 'line':
    case 'path':
      return { x: first.x, y: first.y - 30 }
    default:
      return first
  }
}

function ShapeLabel({ shape }: { shape: OverlayShape }): ReactElement | null {
  if (!shape.text) return null
  const anchor = labelAnchor(shape)
  const color = STROKE_COLORS[shape.color === 'white' ? 'violet' : shape.color]
  return (
    <div
      className="patchy-fade absolute rounded-lg bg-white px-2 py-0.5 text-xs font-semibold whitespace-nowrap shadow-md"
      style={{
        left: Math.max(4, Math.min(anchor.x, window.innerWidth - 160)),
        top: Math.max(4, Math.min(anchor.y, window.innerHeight - 28)),
        color,
        border: `2px solid ${color}`
      }}
    >
      {shape.text}
    </div>
  )
}

export function DrawingLayer({ drawing }: { drawing?: OverlayDrawing }): ReactElement | null {
  if (!drawing || drawing.shapes.length === 0) return null

  return (
    <div
      className="pointer-events-none fixed inset-0"
      // Follows scrolled content; the short glide hides that the offset only updates a few times a second.
      style={{
        transform: `translate(${drawing.offset?.x ?? 0}px, ${drawing.offset?.y ?? 0}px)`,
        transition: 'transform 180ms linear'
      }}
    >
      <svg className="absolute inset-0 size-full">
        <defs>
          {(Object.keys(STROKE_COLORS) as ShapeColor[]).map((color) => (
            <marker
              key={color}
              id={arrowMarkerId(color)}
              viewBox="0 0 10 10"
              refX="7"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" fill={STROKE_COLORS[color]} stroke="white" strokeWidth="1" />
            </marker>
          ))}
        </defs>
        {drawing.shapes.map((shape) =>
          shape.kind === 'highlight' ? <Highlight key={shape.id} shape={shape} /> : <StrokedShape key={shape.id} shape={shape} />
        )}
      </svg>
      {drawing.shapes.map((shape) => (
        <ShapeLabel key={`${shape.id}-label`} shape={shape} />
      ))}
    </div>
  )
}
