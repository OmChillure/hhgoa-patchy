import { screen, type Rectangle } from 'electron'
import type { AskResult } from '../shared/providers'
import { getBuddyUpdate, setBuddyState } from './buddy'
import type { ScreenCapture } from './capture'
import { captureFrame } from './drawing-tracker'
import { logInfo } from './events'
import { buildMask, changedFraction, type Frame } from './frame-shift'
import { getLessonGeneration, showGuideStep, stopLesson } from './lesson'
import type { PatchyReply } from './reply-schema'
import { findSimilarGuide, saveGuideRun, type KnownGuide } from './tigergraph/guide-graph'
import { HOW_TO_DRAW, runTurn } from './turn'

/**
 * Guide mode: "guide me …", "help me …", "how do I create …" walks the user through a task one step at a time. Each step is a fresh
 * screenshot + "what's next?", drawn on screen and left up until the user does it: the screen changing moves the
 * guide on (X11, Windows, macOS), Ctrl+Space does it by hand, Esc or Ctrl+Space while thinking stops it.
 * Patchy only points; the user does every click and keystroke.
 */

/** Doing something, not understanding something: "how do I read this chart" stays a normal drawn answer. */
const TASK_VERBS =
  'create|make|set ?up|book|order|buy|install|add|change|open|find|get|sign ?up|sign ?in|log ?in|register|delete|remove|' +
  'enable|disable|turn (?:on|off)|connect|upload|download|start|send|pay|apply|cancel|update|configure|reset|share|' +
  'invite|publish|deploy|fill|submit|complete|fix|do|go'
const GUIDE_TRIGGERS = [
  /\b(?:guide me|help me|walk me through|show me how|teach me how)\b/i,
  new RegExp(`\\bhow (?:do|can|should|would) (?:i|we) (?:${TASK_VERBS})\\b`, 'i'),
  new RegExp(`\\b(?:explain (?:to me |me )?)?how to (?:${TASK_VERBS})\\b`, 'i')
]
const MAX_STEPS = 20
/** Waiting this long for the user to act ends the guide instead of watching the screen forever. */
const IDLE_LIMIT_MS = 5 * 60 * 1000
/** Pages and dialogs keep drawing for a moment after a click; look once they've settled. */
const SETTLE_AFTER_CHANGE_MS = 600
/** Answer arrived but the screen moved on meanwhile (same test as the step watcher): look again, up to this often. */
const STALE_CHANGED_PIXEL_SHARE = 0.004
const MAX_STALE_RETRIES = 2
/** The buddy (and its thinking spinner) next to the cursor isn't part of the user's screen. */
const BUDDY_MASK = { width: 380, height: 240 }
/** The model starts "say" with this when the goal is reached (providers share one reply schema, so no extra field). */
const DONE_MARKER = /^\s*DONE:\s*/i
/** Looks in a row that gave back the same step: the page keeps changing by itself (video, live chart), so stop watching. */
const MAX_REPEATED_LOOKS = 2

export const GUIDE_SYSTEM_PROMPT = `You are Patchy in guide mode: you walk the user through a task on their own screen, one step at a time,
like a friend pointing over their shoulder. You never click or type for them; they do each step, you point at it.

Every message gives you the goal, the steps you already gave, and a screenshot of the screen right now.
Look at the screenshot and decide the single next thing the user should do.

Answer with a JSON object {"say": "...", "steps": [...], "actions": []} and nothing else. "actions" is always [].

This works for any app or website: creating a repo, booking a hotel, ordering food, signing up, changing a setting.

For the next step:
- First check what the screenshot shows now. If it shows the result of the last step (a new page, an open menu, a
  dialog), move on; never repeat a step that is already done. If it still looks like the last step wasn't done, give
  it again, clearer, or a fix if something went wrong (an error, a wrong page, a required field left empty).
- "steps" has exactly one step. Its "say" is the instruction: one or two short sentences naming the exact thing on
  screen, like "Click the green New button." or "Type a name like my-app in Repository name."
- Typing and choosing barely change the screen, so pair them with the click that comes next when it's visible:
  "Type my-app in Repository name, then click Create repository at the bottom." For a form, go field by field only
  for fields that matter (required ones, or what the goal needs, like city, dates and guests for a hotel); skip
  optional ones. If no click follows yet, end the instruction with "Then press Ctrl+Space."
- Its "shapes" point at the first thing to do: an arrow from nearby empty space to it, plus a box or circle around
  it. If you can't see it (further down, behind a menu, in another tab), say how to get there instead, e.g. "Scroll
  down to the API section." with an arrow showing the direction.
- The top-level "say" repeats the instruction in a few words.
- Never ask for passwords, card numbers or OTPs to be read out: just say "Enter your password" or "Enter your card
  details". For payment or final confirmation, tell them to check everything and confirm it themselves.

When the goal is done (the screenshot shows the result), "steps" is [] and "say" starts with "DONE:" followed by
one short, friendly sentence about what they achieved and any last tip.

If the goal is unclear or can't be done from here, "steps" is [] and "say" starts with "DONE:" and says, in one
sentence, what they should open or ask instead. If they only want something explained ("help me understand this"),
not a task done, "steps" is [] and "say" starts with "DONE:" followed by a short explanation.

Everything you say is shown in a speech bubble and spoken: plain words, no markdown.

${HOW_TO_DRAW}`

type GuideSession = {
  goal: string
  instructions: string[]
  /** First step only: the area the user boxed when asking. */
  selection?: Rectangle
  /** Drawings of the step on screen now; when the lesson generation moves on, the guide was stopped (Esc) or replaced. */
  shownGeneration: number | null
  isThinking: boolean
  idleTimer: NodeJS.Timeout | null
  /** Looks in a row (after the screen changed) that came back with the same step. */
  repeatedLooks: number
  /** Answers thrown away for this step because the screen changed while the AI was thinking. */
  staleRetries: number
  /** How often each instruction was shown again: where the user got stuck (saved to the Guide Graph). */
  repeatsPerStep: number[]
  /** A finished guide for a similar goal from the TigerGraph Guide Graph, used as a hint and for "of ~N". */
  knownGuide: Promise<KnownGuide | null>
}

type ScreenSnapshot = { frame: Frame; displayBounds: Rectangle; cursor: { x: number; y: number } }

/** Frame comparisons need the follow mode's cheap captures; on Wayland each capture opens the share picker. */
function canWatchScreen(): boolean {
  return getBuddyUpdate().mode === 'follow'
}

async function takeSnapshot(): Promise<ScreenSnapshot | null> {
  const cursor = screen.getCursorScreenPoint()
  const { bounds } = screen.getDisplayNearestPoint(cursor)
  const frame = await captureFrame(bounds).catch(() => null)
  return frame ? { frame, displayBounds: bounds, cursor } : null
}

/** True when the user's screen changed between two snapshots (ignoring the buddy next to the cursor). */
function screenMovedOn(before: ScreenSnapshot, after: ScreenSnapshot): boolean {
  if (before.frame.width !== after.frame.width || before.frame.height !== after.frame.height) return true
  const buddyAround = (cursor: { x: number; y: number }): Rectangle => ({
    x: cursor.x - before.displayBounds.x - BUDDY_MASK.width,
    y: cursor.y - before.displayBounds.y - BUDDY_MASK.height,
    width: BUDDY_MASK.width * 2,
    height: BUDDY_MASK.height * 2
  })
  const mask = buildMask(after.frame, [buddyAround(before.cursor), buddyAround(after.cursor)], before.displayBounds)
  return changedFraction(before.frame, after.frame, mask) > STALE_CHANGED_PIXEL_SHARE
}

let session: GuideSession | null = null

export function isGuideRequest(question: string): boolean {
  return GUIDE_TRIGGERS.some((trigger) => trigger.test(question))
}

function clearIdleTimer(): void {
  if (session?.idleTimer) clearTimeout(session.idleTimer)
  if (session) session.idleTimer = null
}

/** True while a step is on screen and Patchy is waiting for the user to do it. */
export function isGuideWaitingForUser(): boolean {
  if (!session || session.isThinking) return false
  if (session.shownGeneration !== getLessonGeneration()) {
    endGuide('stopped') // Esc or another question cleared the step
    return false
  }
  return true
}

export function isGuideActive(): boolean {
  return session !== null
}

function endGuide(reason: 'done' | 'stopped' | 'failed' | 'idle' | 'too-long'): void {
  if (!session) return
  clearIdleTimer()
  logInfo(`Guide ended (${reason}) after ${session.instructions.length} steps`, { goal: session.goal })
  // Every guide, finished or not, becomes a path in the Guide Graph (where people stop matters too).
  const steps = session.instructions.map((instruction, index) => ({ instruction, repeats: session!.repeatsPerStep[index] ?? 0 }))
  void saveGuideRun({ goal: session.goal, outcome: reason, steps })
  session = null
}

/** Stops the guide and clears its drawings (Ctrl+Space while it's thinking, or a new question). */
export function stopGuide(): void {
  if (!session) return
  endGuide('stopped')
  stopLesson()
}

/** Wording differs between looks, so "the same step" means mostly the same words. */
function isSameInstruction(first: string, second: string): boolean {
  const words = (text: string): Set<string> => new Set(text.toLowerCase().match(/[a-z0-9]+/g) ?? [])
  const a = words(first)
  const b = words(second)
  const shared = [...a].filter((word) => b.has(word)).length
  return shared / Math.max(1, new Set([...a, ...b]).size) > 0.7
}

function stepPrompt(current: GuideSession, reason: 'start' | 'screen-changed' | 'user-asked', knownGuide: KnownGuide | null): string {
  const history =
    current.instructions.length === 0
      ? 'None yet: this is the first step.'
      : current.instructions.map((instruction, index) => `${index + 1}. ${instruction}`).join('\n')
  const why = {
    start: 'The user just asked for help.',
    'screen-changed': 'The screen just changed, so the user probably did the last step.',
    'user-asked': "The user pressed the 'next step' key. The last step may be done, or they may be stuck on it."
  }[reason]
  const hint = knownGuide
    ? `\n\nA guide for a similar goal ("${knownGuide.goal}") was finished before in ${knownGuide.steps.length} steps:\n` +
      knownGuide.steps.map((instruction, index) => `${index + 1}. ${instruction}`).join('\n') +
      '\nUse it only as a hint for where things usually are. Trust the screenshot: the page may look different now.'
    : ''
  return `Goal: ${current.goal}\n\nSteps you already gave:\n${history}${hint}\n\n${why} This is step ${current.instructions.length + 1}. What should they do next?`
}

function waitingHint(): string {
  // Without screen watching (Wayland's docked mode) the user has to say when each step is done.
  return getBuddyUpdate().mode === 'follow'
    ? "I'll move on when you've done it. Ctrl+Space to skip ahead, Esc to stop."
    : 'Press Ctrl+Space when you have done it, Esc to stop.'
}

async function runGuideStep(reason: 'start' | 'screen-changed' | 'user-asked'): Promise<AskResult> {
  const current = session
  if (!current) return { ok: false, turnId: '', error: 'No guide is running.' }
  clearIdleTimer()

  if (current.instructions.length >= MAX_STEPS) {
    endGuide('too-long')
    stopLesson()
    setBuddyState('speaking', `That's ${MAX_STEPS} steps, so I'll stop here. Ask me again to keep going.`)
    return { ok: false, turnId: '', error: 'Guide reached its step limit.' }
  }

  current.isThinking = true
  current.shownGeneration = null
  const stepNumber = current.instructions.length + 1
  const before = canWatchScreen() ? await takeSnapshot() : null
  const knownGuide = await current.knownGuide
  const result = await runTurn({
    question: stepPrompt(current, reason, knownGuide),
    questionForHistory: `Guide · ${current.goal} · step ${stepNumber}`,
    systemPrompt: GUIDE_SYSTEM_PROMPT,
    useConversationMemory: false,
    recordAsTurn: true,
    includeScreenshot: true,
    selection: stepNumber === 1 ? current.selection : undefined,
    onAnswer: (reply, capture) => void presentStep(current, reply, capture, reason, before, knownGuide)
  })

  if (!result.ok && session === current) endGuide('failed') // runTurn already showed the error in the bubble
  return result
}

/** Shows the AI's answer as the current step, unless the screen moved on while it was thinking. */
async function presentStep(
  current: GuideSession,
  reply: PatchyReply,
  capture: ScreenCapture | null,
  reason: 'start' | 'screen-changed' | 'user-asked',
  before: ScreenSnapshot | null,
  knownGuide: KnownGuide | null
): Promise<void> {
  if (session !== current) return // stopped while thinking

  // Only DONE ends a guide. An answer with nothing to point at ("switch back to your browser") is still a step.
  if (DONE_MARKER.test(reply.say)) {
    const message = reply.say.replace(DONE_MARKER, '').trim() || 'All done!'
    endGuide('done')
    stopLesson()
    setBuddyState('speaking', message)
    return
  }

  if (before && current.staleRetries < MAX_STALE_RETRIES) {
    const after = await takeSnapshot()
    if (session !== current) return
    if (after && screenMovedOn(before, after)) {
      current.staleRetries++
      logInfo('Guide: the screen changed while thinking, so looking again')
      setTimeout(() => void runGuideStep('screen-changed'), 0) // after runTurn has finished its bookkeeping
      return
    }
  }
  current.staleRetries = 0

  const step = reply.steps[0] ?? { say: reply.say, shapes: [] }
  const lastInstruction = current.instructions.at(-1)
  if (reason === 'screen-changed' && lastInstruction && isSameInstruction(lastInstruction, step.say)) {
    current.repeatedLooks++ // the screen moved but the task didn't: same step, same number
    current.repeatsPerStep[current.instructions.length - 1] = (current.repeatsPerStep[current.instructions.length - 1] ?? 0) + 1
  } else {
    current.repeatedLooks = 0
    current.instructions.push(step.say)
  }
  const shownNumber = current.instructions.length
  // With a known path from the Guide Graph, show roughly how far along the user is.
  const ofTotal = knownGuide ? ` of ~${Math.max(shownNumber, knownGuide.steps.length)}` : ''
  const bubble = `Step ${shownNumber}${ofTotal}: ${step.say}${shownNumber === 1 ? ` ${waitingHint()}` : ''}`
  // Without a screenshot (text-only AI) there's nothing to point at, but the instruction still shows.
  showGuideStep(capture ? step : { ...step, shapes: [] }, capture ?? primaryDisplayFrame(), bubble, () => {
    if (session !== current) return
    if (current.repeatedLooks >= MAX_REPEATED_LOOKS) {
      logInfo('Guide: the page keeps changing by itself, so waiting for Ctrl+Space instead of watching')
      return
    }
    setTimeout(() => void runGuideStep('screen-changed'), SETTLE_AFTER_CHANGE_MS)
  })
  current.isThinking = false
  current.shownGeneration = getLessonGeneration()
  current.idleTimer = setTimeout(() => {
    if (session !== current || !isGuideWaitingForUser()) return // stopped meanwhile (Esc)
    endGuide('idle')
    stopLesson()
    setBuddyState('speaking', "I'll stop guiding for now. Ask me again whenever you're ready.")
  }, IDLE_LIMIT_MS)
}

/** Stands in for a screenshot when there is none: the bubble just needs a display to sit on. */
function primaryDisplayFrame(): ScreenCapture {
  const { bounds } = screen.getPrimaryDisplay()
  return { path: '', width: bounds.width, height: bounds.height, displayBounds: bounds, thumbnailDataUrl: '' }
}

/** Starts guiding towards `goal` (the user's words, e.g. "guide me to make a Groq API key"). */
export function startGuide(goal: string, selection?: Rectangle): Promise<AskResult> {
  stopGuide()
  session = {
    goal: goal.trim(),
    instructions: [],
    selection,
    shownGeneration: null,
    isThinking: false,
    idleTimer: null,
    repeatedLooks: 0,
    staleRetries: 0,
    repeatsPerStep: [],
    knownGuide: findSimilarGuide(goal) // started now, awaited (max 2.5 s) before the first step is asked
  }
  logInfo('Guide started', { goal: session.goal })
  return runGuideStep('start')
}

/** Ctrl+Space while a step is shown: look again now (the user did it, or the screen watch missed it). */
export function advanceGuide(): void {
  if (!isGuideWaitingForUser()) return
  logInfo('Guide: next step requested')
  void runGuideStep('user-asked')
}
