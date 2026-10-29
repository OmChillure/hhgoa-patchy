import { SHAPE_COLORS, SHAPE_KINDS, type ShapeColor, type ShapeKind } from '../shared/drawing'

const SHAPE_SCHEMA = {
  type: 'object',
  properties: {
    kind: { type: 'string', enum: SHAPE_KINDS },
    points: {
      type: 'array',
      description:
        'Screenshot pixel coordinates [x, y]. arrow/line: [from, to] (arrow tip at "to"). circle: [center]. ' +
        'box/highlight: [top-left, bottom-right]. label/pointer: [position]. path: 2+ points.',
      items: { type: 'array', items: { type: 'number' } }
    },
    radius: { type: ['number', 'null'], description: 'Circle radius in screenshot pixels; null for other kinds.' },
    text: { type: ['string', 'null'], description: 'Short label (1-3 words) or null.' },
    color: { type: 'string', enum: SHAPE_COLORS }
  },
  required: ['kind', 'points', 'radius', 'text', 'color'],
  additionalProperties: false
} as const

/**
 * The JSON every provider must reply with. Every property is required and extra ones are rejected
 * so the same schema works with Codex's strict structured outputs (nullable fields use type unions).
 */
export const PATCHY_REPLY_SCHEMA = {
  type: 'object',
  properties: {
    say: {
      type: 'string',
      description: 'What Patchy says out loud. Without steps: the whole answer. With steps: a one-sentence takeaway said at the end.'
    },
    steps: {
      type: 'array',
      description: 'A drawing lesson over the screenshot. Empty when drawing would not help or there is no screenshot.',
      items: {
        type: 'object',
        properties: {
          say: { type: 'string', description: 'One or two short sentences said while this step is drawn.' },
          shapes: { type: 'array', items: SHAPE_SCHEMA }
        },
        required: ['say', 'shapes'],
        additionalProperties: false
      }
    }
  },
  required: ['say', 'steps'],
  additionalProperties: false
} as const

export type ReplyShape = {
  kind: ShapeKind
  points: [number, number][]
  radius: number | null
  text: string | null
  color: ShapeColor
}

export type ReplyStep = {
  say: string
  shapes: ReplyShape[]
}

export type PatchyReply = {
  say: string
  steps: ReplyStep[]
}

const MAX_STEPS = 6
const MAX_SHAPES_PER_STEP = 6

function toReplyShape(value: unknown): ReplyShape | null {
  if (typeof value !== 'object' || value === null) return null
  const candidate = value as Record<string, unknown>
  if (!SHAPE_KINDS.includes(candidate.kind as ShapeKind)) return null

  const points = Array.isArray(candidate.points)
    ? candidate.points.filter(
        (point): point is [number, number] =>
          Array.isArray(point) && point.length >= 2 && Number.isFinite(point[0]) && Number.isFinite(point[1])
      )
    : []
  if (points.length === 0) return null

  return {
    kind: candidate.kind as ShapeKind,
    points: points.map(([x, y]) => [x, y]),
    radius: typeof candidate.radius === 'number' && Number.isFinite(candidate.radius) ? candidate.radius : null,
    text: typeof candidate.text === 'string' && candidate.text.trim() ? candidate.text.trim().slice(0, 40) : null,
    color: SHAPE_COLORS.includes(candidate.color as ShapeColor) ? (candidate.color as ShapeColor) : 'violet'
  }
}

function toReplyStep(value: unknown): ReplyStep | null {
  if (typeof value !== 'object' || value === null) return null
  const candidate = value as { say?: unknown; shapes?: unknown }
  if (typeof candidate.say !== 'string' || !candidate.say.trim()) return null
  const shapes = Array.isArray(candidate.shapes)
    ? candidate.shapes.map(toReplyShape).filter((shape): shape is ReplyShape => shape !== null)
    : []
  return { say: candidate.say.trim(), shapes: shapes.slice(0, MAX_SHAPES_PER_STEP) }
}

/** Validates a provider reply; drops malformed steps and shapes instead of failing the whole answer. */
export function toPatchyReply(value: unknown): PatchyReply | null {
  if (typeof value !== 'object' || value === null) return null
  const candidate = value as { say?: unknown; steps?: unknown }
  if (typeof candidate.say !== 'string' || candidate.say.trim() === '') return null

  const steps = Array.isArray(candidate.steps)
    ? candidate.steps.map(toReplyStep).filter((step): step is ReplyStep => step !== null)
    : []
  return { say: candidate.say.trim(), steps: steps.slice(0, MAX_STEPS) }
}

/** A reply that's just text, for providers that answered without JSON. */
export function textOnlyReply(text: string): PatchyReply {
  return { say: text.trim(), steps: [] }
}

/** Finds the reply JSON in model text that may be wrapped in code fences or chatter. */
export function parseReplyText(text: string): PatchyReply | null {
  const withoutFences = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')

  const candidates = [withoutFences]
  const firstBrace = withoutFences.indexOf('{')
  const lastBrace = withoutFences.lastIndexOf('}')
  if (firstBrace !== -1 && lastBrace > firstBrace) candidates.push(withoutFences.slice(firstBrace, lastBrace + 1))

  for (const candidate of candidates) {
    try {
      const reply = toPatchyReply(JSON.parse(candidate))
      if (reply) return reply
    } catch {
      // not JSON, try the next candidate
    }
  }
  return null
}
