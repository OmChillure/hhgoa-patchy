import { ACTION_TYPES, type ActionType, type Plan } from '../shared/actions'
import { SHAPE_COLORS, SHAPE_KINDS, type ShapeColor, type ShapeKind } from '../shared/drawing'

const nullableString = (description: string): { type: ['string', 'null']; description: string } => ({
  type: ['string', 'null'],
  description
})

const ACTION_SCHEMA = {
  type: 'object',
  properties: {
    type: { type: 'string', enum: ACTION_TYPES },
    title: { type: 'string', description: 'Short description for the approval card, e.g. "Search flights Pune → Goa, Sat 15 Nov".' },
    url: nullableString('open_url: full https URL. Otherwise null.'),
    query: nullableString('web_search / site_search: what to search for, with all details (places, dates, people). Otherwise null.'),
    site: nullableString('site_search: a known site id or a domain like "ikea.com". web_search: optional engine id. Otherwise null.'),
    text: nullableString('copy_text: the full text to copy. Otherwise null.'),
    plan: {
      anyOf: [
        {
          type: 'object',
          description: 'show_plan only.',
          properties: {
            title: { type: 'string' },
            sections: {
              type: 'array',
              items: {
                type: 'object',
                properties: { heading: { type: 'string' }, items: { type: 'array', items: { type: 'string' } } },
                required: ['heading', 'items'],
                additionalProperties: false
              }
            }
          },
          required: ['title', 'sections'],
          additionalProperties: false
        },
        { type: 'null' }
      ]
    }
  },
  required: ['type', 'title', 'url', 'query', 'site', 'text', 'plan'],
  additionalProperties: false
} as const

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
    },
    actions: {
      type: 'array',
      description: 'Things to do for the user (open sites, search, show a plan, copy text). Empty unless they asked for something done.',
      items: ACTION_SCHEMA
    }
  },
  required: ['say', 'steps', 'actions'],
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

/** An action as the model sent it; ids are added when the workflow is proposed. */
export type ReplyAction = {
  type: ActionType
  title: string
  url?: string
  query?: string
  site?: string
  text?: string
  plan?: Plan
}

export type PatchyReply = {
  say: string
  steps: ReplyStep[]
  actions: ReplyAction[]
}

const MAX_STEPS = 6
const MAX_SHAPES_PER_STEP = 6
const MAX_ACTIONS = 8

function optionalText(value: unknown, maxLength: number): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim().slice(0, maxLength) : undefined
}

function toPlan(value: unknown): Plan | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  const candidate = value as { title?: unknown; sections?: unknown }
  const title = optionalText(candidate.title, 120)
  if (!title || !Array.isArray(candidate.sections)) return undefined
  const sections = candidate.sections.flatMap((section) => {
    const heading = optionalText((section as { heading?: unknown })?.heading, 120)
    const items = (section as { items?: unknown })?.items
    if (!heading || !Array.isArray(items)) return []
    return [{ heading, items: items.flatMap((item) => optionalText(item, 300) ?? []).slice(0, 20) }]
  })
  return { title, sections: sections.slice(0, 14) }
}

/** Keeps an action only if it has what its type needs (a URL to open, a query to search...). */
function toReplyAction(value: unknown): ReplyAction | null {
  if (typeof value !== 'object' || value === null) return null
  const candidate = value as Record<string, unknown>
  if (!ACTION_TYPES.includes(candidate.type as ActionType)) return null

  const action: ReplyAction = {
    type: candidate.type as ActionType,
    title: optionalText(candidate.title, 140) ?? String(candidate.type),
    url: optionalText(candidate.url, 2000),
    query: optionalText(candidate.query, 500),
    site: optionalText(candidate.site, 100),
    text: optionalText(candidate.text, 10_000),
    plan: toPlan(candidate.plan)
  }

  switch (action.type) {
    case 'open_url':
      return action.url && /^https?:\/\//i.test(action.url) ? action : null
    case 'web_search':
    case 'site_search':
      return action.query ? action : null
    case 'show_plan':
      return action.plan ? action : null
    case 'copy_text':
      return action.text ? action : null
  }
}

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
  const candidate = value as { say?: unknown; steps?: unknown; actions?: unknown }
  if (typeof candidate.say !== 'string' || candidate.say.trim() === '') return null

  const steps = Array.isArray(candidate.steps)
    ? candidate.steps.map(toReplyStep).filter((step): step is ReplyStep => step !== null)
    : []
  const actions = Array.isArray(candidate.actions)
    ? candidate.actions.map(toReplyAction).filter((action): action is ReplyAction => action !== null)
    : []
  return { say: candidate.say.trim(), steps: steps.slice(0, MAX_STEPS), actions: actions.slice(0, MAX_ACTIONS) }
}

/** A reply that's just text, for providers that answered without JSON. */
export function textOnlyReply(text: string): PatchyReply {
  return { say: text.trim(), steps: [], actions: [] }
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
