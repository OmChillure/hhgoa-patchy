import { randomUUID } from 'node:crypto'
import type { GuideGraphStats } from '../../shared/guide-graph'
import { getSignedInUserId } from '../account/account'
import { logInfo, logWarn } from '../events'
import { isTigerGraphConfigured, runInstalledQuery, upsertToGraph } from './client'

/**
 * The Guide Graph (tigergraph/setup.gsql): every finished guide becomes a path
 *   PatchyUser -RAN-> GuideRun -HAS_STEP-> Step -NEXT_STEP-> Step,   GuideRun -ABOUT- Keyword
 * and a new guide asks for the finished run sharing the most keywords with its goal, to use as a hint.
 */

/** A hint must never hold up the first step for long. */
const LOOKUP_TIMEOUT_MS = 2500
/** A past run counts as "the same task" only when it shares this many keywords (or all of a one-word goal). */
const MIN_SHARED_KEYWORDS = 2

// Words that say how someone asks, not what they want done.
const FILLER_WORDS = new Set(
  ('a an the to in on of for with and or my me i we you your this that it is are can could would should please ' +
    'guide help show walk through teach how do does explain want need let lets just here there now some new ' +
    'from into at by about using via').split(' ')
)
// Same thing, different words: "repo" and "repository" must meet in the graph.
const SAME_WORD: Record<string, string> = {
  repo: 'repository', repos: 'repository', repositories: 'repository',
  make: 'create', add: 'create', setup: 'set-up', signup: 'sign-up', register: 'sign-up', login: 'log-in', signin: 'log-in',
  apikey: 'key', hotels: 'hotel', stay: 'hotel', buy: 'order'
}

export function keywordsOf(goal: string): string[] {
  const words = goal.toLowerCase().match(/[a-z0-9]+/g) ?? []
  const keywords = words
    .map((word) => SAME_WORD[word] ?? word.replace(/(?<=[a-z]{3}[^s])s$/, '')) // light plural folding: hotels -> hotel (not class)
    .filter((word) => word.length >= 3 && !FILLER_WORDS.has(word))
  return [...new Set(keywords)].slice(0, 8)
}

export type KnownGuide = { goal: string; steps: string[]; sharedKeywords: number }

type PrintedVertex = { v_id?: string; attributes?: Record<string, unknown> }

/** The best finished guide for a similar goal, or null (no match, not set up, slow, or TigerGraph is asleep). */
export async function findSimilarGuide(goal: string): Promise<KnownGuide | null> {
  const words = keywordsOf(goal)
  if (!isTigerGraphConfigured() || words.length === 0) return null
  try {
    const results = await runInstalledQuery('similar_guide', { words }, LOOKUP_TIMEOUT_MS)
    const run = ((results.find((result) => 'Runs' in result)?.Runs ?? []) as PrintedVertex[])[0]
    const steps = (results.find((result) => 'Steps' in result)?.Steps ?? []) as PrintedVertex[]
    const shared = Number(run?.attributes?.['@shared'] ?? 0)
    if (!run || steps.length === 0 || shared < Math.min(MIN_SHARED_KEYWORDS, words.length)) return null

    const orderedSteps = steps
      .map((step) => ({ number: Number(step.attributes?.step_no ?? 0), text: String(step.attributes?.instruction ?? '') }))
      .filter((step) => step.text)
      .sort((first, second) => first.number - second.number)
      .map((step) => step.text)
    logInfo(`Guide Graph: found a similar guide (${orderedSteps.length} steps)`, { goal: run.attributes?.goal, sharedKeywords: shared })
    return { goal: String(run.attributes?.goal ?? ''), steps: orderedSteps, sharedKeywords: shared }
  } catch (error) {
    logWarn('Guide Graph lookup skipped', { error: error instanceof Error ? error.message : String(error) })
    return null
  }
}

export type FinishedGuide = {
  goal: string
  outcome: 'done' | 'stopped' | 'failed' | 'idle' | 'too-long'
  /** Instructions in order, with how many extra times each was shown (the user got stuck there). */
  steps: { instruction: string; repeats: number }[]
}

function tigerGraphDateTime(date: Date): string {
  return date.toISOString().slice(0, 19).replace('T', ' ') // "2026-10-30 16:00:00" (UTC)
}

/** Saves a finished guide as a path. Runs in the background; a failure only shows in the Logs tab. */
export async function saveGuideRun(guide: FinishedGuide): Promise<void> {
  if (!isTigerGraphConfigured() || guide.steps.length === 0) return
  const runId = randomUUID()
  const userId = getSignedInUserId() ?? 'signed-out'
  const stepId = (index: number): string => `${runId}:${index + 1}`
  const words = keywordsOf(guide.goal)

  const value = (attribute: unknown): { value: unknown } => ({ value: attribute })
  const steps: Record<string, unknown> = {}
  guide.steps.forEach((step, index) => {
    steps[stepId(index)] = { instruction: value(step.instruction), step_no: value(index + 1), repeats: value(step.repeats) }
  })
  const nextSteps: Record<string, unknown> = {}
  guide.steps.slice(0, -1).forEach((_step, index) => {
    nextSteps[stepId(index)] = { NEXT_STEP: { Step: { [stepId(index + 1)]: {} } } }
  })

  try {
    await upsertToGraph({
      vertices: {
        PatchyUser: { [userId]: {} },
        GuideRun: {
          [runId]: {
            goal: value(guide.goal),
            outcome: value(guide.outcome),
            step_count: value(guide.steps.length),
            finished_at: value(tigerGraphDateTime(new Date()))
          }
        },
        Step: steps,
        Keyword: Object.fromEntries(words.map((word) => [word, {}]))
      },
      edges: {
        PatchyUser: { [userId]: { RAN: { GuideRun: { [runId]: {} } } } },
        GuideRun: {
          [runId]: {
            HAS_STEP: { Step: Object.fromEntries(guide.steps.map((_step, index) => [stepId(index), {}])) },
            ABOUT: { Keyword: Object.fromEntries(words.map((word) => [word, {}])) }
          }
        },
        Step: nextSteps
      }
    })
    logInfo(`Guide Graph: saved this guide (${guide.steps.length} steps, ${guide.outcome})`, { keywords: words })
  } catch (error) {
    logWarn("Guide Graph: couldn't save this guide", { error: error instanceof Error ? error.message : String(error) })
  }
}

export async function getGuideGraphStats(): Promise<GuideGraphStats> {
  if (!isTigerGraphConfigured()) return { configured: false }
  try {
    const results = await runInstalledQuery('guide_stats', {}, 5000)
    const totals = results.find((result) => 'total_runs' in result) ?? {}
    const words = (results.find((result) => 'Words' in result)?.Words ?? []) as PrintedVertex[]
    return {
      configured: true,
      totalRuns: Number(totals.total_runs ?? 0),
      finishedRuns: Number(totals.total_done ?? 0),
      topTopics: words.map((word) => ({
        word: String(word.v_id ?? word.attributes?.word ?? ''),
        runs: Number(word.attributes?.['@runs'] ?? 0),
        finished: Number(word.attributes?.['@done'] ?? 0)
      }))
    }
  } catch (error) {
    return { configured: true, error: error instanceof Error ? error.message : String(error) }
  }
}
