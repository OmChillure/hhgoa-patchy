import type { Rectangle } from 'electron'
import { randomUUID } from 'node:crypto'
import type { AskResult, ProviderId, ProviderStatus } from '../shared/providers'
import { KNOWN_SITE_IDS } from './actions/site-search'
import { setBuddyState, showSelectionHighlight } from './buddy'
import { captureScreen, deleteCapture, type ScreenCapture } from './capture'
import { logInfo, logWarn, recordEvent } from './events'
import { playLesson, stopLesson } from './lesson'
import { detectProviders, getProvider } from './providers/registry'
import type { PatchyReply } from './reply-schema'
import { getSettings, updateSettings } from './settings'
import { proposeWorkflow } from './workflow'

const TURN_TIMEOUT_MS = 120_000

/** How many earlier questions and answers are sent along so follow-ups ("and this one?") make sense. */
const MEMORY_TURN_COUNT = 6
/** After this long without a question, the next one starts a fresh conversation. */
const MEMORY_IDLE_RESET_MS = 15 * 60 * 1000

/** Shape rules, shared with guide mode's prompt (guide.ts). */
export const HOW_TO_DRAW = `How to draw (shapes):
- Coordinates are pixels in the attached screenshot, origin top-left; the screenshot size is given with the question.
- Look carefully and place shapes on the exact element you mean. Prefer generous shapes: circles and boxes a bit
  larger than the target, highlights over whole regions, arrows pointing at a target from empty space.
- kind: "circle" [center] + radius; "box" or "highlight" [top-left, bottom-right]; "arrow" [from, to];
  "line" [from, to] (e.g. support/resistance, trend); "path" [p1, p2, ...] (trace a curve or move);
  "label" [position] + text; "pointer" [position] moves your cursor there without drawing.
- text: optional 1-3 word label shown next to the shape, else null. radius: null except for circles.
- color: "violet" by default; "green" good/up/support, "red" bad/down/resistance/errors, "yellow" attention,
  "blue" neutral info, "white" on dark backgrounds.`

const PATCHY_SYSTEM_PROMPT = `You are Patchy, a friendly AI buddy that lives next to the user's mouse cursor on their computer.
You help with whatever they're doing: explaining what's on screen, code, errors, charts, videos, apps, and everyday tasks.
You can draw on the user's screen to teach, like a teacher at a whiteboard.

How to talk:
- Everything you say is shown in a speech bubble and later spoken, so talk like a helpful friend: short sentences,
  plain words, no markdown, no lists.
- If a screenshot is attached, it shows the user's screen right now. Refer to what you see in it.
- If you're not sure what the user means, ask one short question.
- For trading charts, explain what the chart shows for learning; never give buy or sell advice.
- For videos, if the frame looks mid-motion, suggest pausing so your drawings line up.

Answer with a JSON object {"say": "...", "steps": [...], "actions": [...]} and nothing else.

When to draw (steps):
- Draw when pointing at things makes the answer clearer: charts, UI elements, code, diagrams, video frames,
  "where is X", "explain this". Use 1-5 steps, each with one or two sentences in "say" and 1-3 shapes.
- Don't draw for chit-chat, general knowledge, or when no screenshot is attached: then "steps" is [] and "say"
  holds the whole answer in 1-4 sentences.
- With steps, "say" is a one-sentence takeaway shown after the last step.

${HOW_TO_DRAW}

When to act (actions):
- When the user asks you to do something (open, find, search, look up, plan, book, order, buy, compare, draft,
  write), return actions that set it up. The user approves them on a card before anything runs.
- Combine actions into a workflow, e.g. "plan a Goa trip Saturday and order biryani tonight" -> site_search
  google_flights, site_search ixigo_trains, show_plan with the itinerary, site_search swiggy "biryani".
- You can't log in, pay, or click inside websites: you open the right pages with the search filled in, and the
  user finishes there. Never claim something is booked, bought or sent.
- In "say", tell the user what you've lined up for them to approve, in one or two sentences. Otherwise "actions"
  is [].

Action types (set unused fields to null):
- "site_search": "site" + "query". Known site ids: ${KNOWN_SITE_IDS.join(', ')}; or any domain like "ikea.com".
  Put every detail in the query: places, dates (use real dates), number of people, budget, sizes.
- "web_search": "query" (+ optional "site" "youtube" or "google_maps"). Use for general lookups.
- "open_url": "url", only when you know the exact page (a docs page, a profile, a repo).
- "show_plan": "plan" {title, sections: [{heading, items}]} for itineraries, checklists, schedules, study plans.
- "copy_text": "text" for drafts the user will paste (emails, messages, posts, code snippets).
- "title": a short, specific description for the approval card.

Earlier messages from this conversation may come before the question; use them for follow-ups.`

type MemoryEntry = { question: string; answer: string; actionTitles: string[]; askedAt: number }

let conversationMemory: MemoryEntry[] = []

/** Forgets earlier questions (also happens on its own after 15 minutes without one). */
export function resetConversation(): void {
  conversationMemory = []
  logInfo('Started a new conversation')
}

function rememberTurn(question: string, reply: PatchyReply): void {
  const answer = [...reply.steps.map((step) => step.say), reply.say].join(' ')
  conversationMemory.push({ question, answer, actionTitles: reply.actions.map((action) => action.title), askedAt: Date.now() })
  conversationMemory = conversationMemory.slice(-MEMORY_TURN_COUNT)
}

/** Earlier turns as text. The CLIs run each question fresh, so the history travels in the prompt. */
function conversationContext(): string {
  const lastEntry = conversationMemory.at(-1)
  if (lastEntry && Date.now() - lastEntry.askedAt > MEMORY_IDLE_RESET_MS) conversationMemory = []
  if (conversationMemory.length === 0) return ''

  const lines = conversationMemory.map((entry) => {
    const actions = entry.actionTitles.length > 0 ? ` (lined up: ${entry.actionTitles.join('; ')})` : ''
    return `User: ${entry.question}\nPatchy: ${entry.answer}${actions}`
  })
  return `Earlier in this conversation (oldest first, screenshots not included):\n${lines.join('\n')}\n\nNow the user asks:\n`
}

let turnInProgress = false
let currentTurnId: string | null = null
/** Set by the stop hotkey: the answer to this turn is still recorded but no longer shown. */
let cancelledTurnId: string | null = null

export function isTurnInProgress(): boolean {
  return turnInProgress
}

/** Stops showing the answer to the question in flight. The CLI keeps running until it finishes. */
export function cancelCurrentTurn(): void {
  if (currentTurnId) cancelledTurnId = currentTurnId
}

/** The provider the user picked, or the first logged-in one (remembered for next time). */
async function resolveActiveProvider(): Promise<ProviderStatus | null> {
  const statuses = await detectProviders()
  const { activeProviderId } = getSettings()
  const chosen = statuses.find((status) => status.id === activeProviderId && status.installed && status.loggedIn)
  if (chosen) return chosen

  const firstReady = statuses.find((status) => status.installed && status.loggedIn)
  if (firstReady) {
    updateSettings({ activeProviderId: firstReady.id })
    logInfo(`Using ${firstReady.name} as the AI provider`)
  }
  return firstReady ?? null
}

/**
 * Gets the active AI ready before the question is asked (the ask box just opened), so the answer comes back
 * sooner. `extraSystemPrompts` covers other kinds of questions, like guide steps.
 */
export async function warmUpForQuestion(extraSystemPrompts: string[] = []): Promise<void> {
  const status = await resolveActiveProvider()
  const provider = status ? getProvider(status.id) : undefined
  if (!provider?.warmUp) return
  for (const systemPrompt of [PATCHY_SYSTEM_PROMPT, ...extraSystemPrompts]) provider.warmUp(systemPrompt)
}

type RunTurnOptions = {
  question: string
  /** Defaults to the active provider. */
  providerId?: ProviderId
  /** Provider tests are logged but don't show up in Conversations, and don't move the buddy. */
  recordAsTurn: boolean
  /** Attach a screenshot of the user's screen (skipped for text-only providers). */
  includeScreenshot?: boolean
  /** A box the user drew on screen (desktop coordinates); the answer focuses on it. */
  selection?: Rectangle
  /** Replaces Patchy's usual instructions (guide mode). */
  systemPrompt?: string
  /** Sends and remembers the recent conversation. Off for guide steps, which carry their own history. */
  useConversationMemory?: boolean
  /** What Conversations and the account history show instead of the full prompt text. */
  questionForHistory?: string
  /** Shows the answer instead of the usual lesson / speech bubble / approval card. */
  onAnswer?: (reply: PatchyReply, capture: ScreenCapture | null) => void
}

/** Desktop coordinates -> screenshot pixel corners, clamped to the screenshot. */
function toScreenshotRect(selection: Rectangle, capture: ScreenCapture): { x1: number; y1: number; x2: number; y2: number } {
  const scaleX = capture.width / capture.displayBounds.width
  const scaleY = capture.height / capture.displayBounds.height
  const clampX = (value: number): number => Math.round(Math.min(Math.max(value, 0), capture.width))
  const clampY = (value: number): number => Math.round(Math.min(Math.max(value, 0), capture.height))
  const left = selection.x - capture.displayBounds.x
  const top = selection.y - capture.displayBounds.y
  return {
    x1: clampX(left * scaleX),
    y1: clampY(top * scaleY),
    x2: clampX((left + selection.width) * scaleX),
    y2: clampY((top + selection.height) * scaleY)
  }
}

function shortErrorForBubble(message: string): string {
  const firstSentence = message.split(/(?<=[.!?])\s/)[0] ?? message
  return `Sorry, that didn't work: ${firstSentence.slice(0, 140)}`
}

async function tryCaptureScreen(turnId: string): Promise<ScreenCapture | null> {
  try {
    return await captureScreen(turnId)
  } catch (error) {
    logWarn('Asking without a screenshot', { turnId, error: error instanceof Error ? error.message : String(error) })
    return null
  }
}

export async function runTurn(options: RunTurnOptions): Promise<AskResult> {
  const turnId = randomUUID()
  const question = options.question.trim()
  if (!question) return { ok: false, turnId, error: 'Type a question first.' }
  if (turnInProgress) return { ok: false, turnId, error: 'Patchy is still answering the last question.' }

  const status = options.providerId
    ? (await detectProviders()).find((candidate) => candidate.id === options.providerId)
    : await resolveActiveProvider()
  const provider = status ? getProvider(status.id) : undefined

  if (!status || !provider) {
    return { ok: false, turnId, error: 'No AI provider is ready. Log in to Claude Code, Codex or Grok in the Providers tab.' }
  }
  if (!status.installed || !status.loggedIn) {
    return { ok: false, turnId, error: `${status.name} isn't ${status.installed ? 'logged in' : 'installed'} yet.`, providerId: status.id, providerName: status.name }
  }

  turnInProgress = true
  currentTurnId = turnId
  const startedAt = Date.now()
  const movesBuddy = options.recordAsTurn
  const wasCancelled = (): boolean => cancelledTurnId === turnId
  if (movesBuddy) {
    stopLesson() // a new question wipes the previous drawings
    setBuddyState('thinking')
  }

  let capture: ScreenCapture | null = null
  if (options.includeScreenshot) {
    if (provider.supportsImages) capture = await tryCaptureScreen(turnId)
    else logInfo(`${provider.name} can't see images, so it's answering without your screen`, { turnId })
  }

  // The model's coordinates (used for drawing later) refer to this pixel size.
  const today = new Date().toLocaleDateString('en-CA', { weekday: 'long', year: 'numeric', month: '2-digit', day: '2-digit' })
  const usesMemory = movesBuddy && options.useConversationMemory !== false
  let userText = `${usesMemory ? conversationContext() : ''}${question}\n\n[Today is ${today}.]`
  if (capture) userText += `\n[A screenshot of the user's screen is attached: ${capture.width}x${capture.height} pixels.]`

  const selectionInScreenshot = capture && options.selection ? toScreenshotRect(options.selection, capture) : null
  if (selectionInScreenshot) {
    const { x1, y1, x2, y2 } = selectionInScreenshot
    userText += `\n[The user drew a box around the area from (${x1}, ${y1}) to (${x2}, ${y2}) in screenshot pixels. Focus your answer on what is inside that box.]`
  }
  if (movesBuddy && capture && options.selection) {
    // Shown after the capture so the highlight itself isn't in the screenshot.
    const { displayBounds } = capture
    showSelectionHighlight(displayBounds, { ...options.selection, x: options.selection.x - displayBounds.x, y: options.selection.y - displayBounds.y })
  }

  logInfo(`Asking ${provider.name}`, {
    turnId,
    question,
    withScreenshot: capture !== null,
    screenshotSize: capture ? { width: capture.width, height: capture.height } : undefined,
    displayBounds: capture?.displayBounds,
    selectionOnScreen: options.selection,
    selectionInScreenshot
  })

  try {
    const reply = await provider.ask({
      systemPrompt: PATCHY_SYSTEM_PROMPT,
      userText,
      screenshotPath: capture?.path,
      timeoutMs: TURN_TIMEOUT_MS
    })
    const durationMs = Date.now() - startedAt
    const historyQuestion = options.questionForHistory ?? question
    const detail = {
      turnId,
      question: historyQuestion,
      reply: reply.say,
      providerId: provider.id,
      providerName: provider.name,
      durationMs,
      screenshotThumbnail: capture?.thumbnailDataUrl,
      steps: reply.steps.map((step) => ({ say: step.say, shapeCount: step.shapes.length })),
      actions: reply.actions.map((action) => ({ type: action.type, title: action.title })),
      plans: reply.actions.flatMap((action) => (action.plan ? [action.plan] : []))
    }

    if (options.recordAsTurn) {
      recordEvent({ kind: 'turn', level: 'info', title: historyQuestion.slice(0, 120), detail })
      if (usesMemory) rememberTurn(question, reply)
    } else {
      logInfo(`${provider.name} test passed in ${(durationMs / 1000).toFixed(1)}s`, detail)
    }
    if (movesBuddy && wasCancelled()) {
      logInfo('Answer arrived after you stopped Patchy, so it was not shown', { turnId })
    } else if (movesBuddy && options.onAnswer) {
      options.onAnswer(reply, capture)
    } else if (movesBuddy) {
      // Drawings only make sense over the screenshot they were made for.
      if (capture && reply.steps.length > 0) void playLesson(reply, capture)
      else setBuddyState('speaking', reply.say)
      if (reply.actions.length > 0) proposeWorkflow(question, reply.actions)
    }
    return { ok: true, turnId, say: reply.say, providerId: provider.id, providerName: provider.name, durationMs }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    const historyQuestion = options.questionForHistory ?? question
    const detail = { turnId, question: historyQuestion, error: message, providerId: provider.id, providerName: provider.name, durationMs: Date.now() - startedAt }

    if (options.recordAsTurn) {
      recordEvent({ kind: 'turn', level: 'error', title: historyQuestion.slice(0, 120), detail })
    } else {
      logWarn(`${provider.name} test failed`, detail)
    }
    if (movesBuddy && !wasCancelled()) setBuddyState('speaking', shortErrorForBubble(message))
    return { ok: false, turnId, error: message, providerId: provider.id, providerName: provider.name }
  } finally {
    turnInProgress = false
    currentTurnId = null
    if (capture) await deleteCapture(capture)
  }
}
