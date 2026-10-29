/**
 * The JSON every provider must reply with. Starts with just `say`; drawing `steps` and `actions`
 * join in build steps 5 and 6. Every property is required and extra ones are rejected so the
 * same schema works with Codex's strict structured outputs.
 */
export const PATCHY_REPLY_SCHEMA = {
  type: 'object',
  properties: {
    say: { type: 'string', description: 'What Patchy says out loud. 1-4 short sentences, no markdown.' }
  },
  required: ['say'],
  additionalProperties: false
} as const

export type PatchyReply = {
  say: string
}

export function toPatchyReply(value: unknown): PatchyReply | null {
  if (typeof value !== 'object' || value === null) return null
  const say = (value as { say?: unknown }).say
  if (typeof say !== 'string' || say.trim() === '') return null
  return { say: say.trim() }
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
