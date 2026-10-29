import { randomUUID } from 'node:crypto'
import type { AskResult, ProviderId, ProviderStatus } from '../shared/providers'
import { setBuddyState } from './buddy'
import { captureScreen, deleteCapture, type ScreenCapture } from './capture'
import { logInfo, logWarn, recordEvent } from './events'
import { detectProviders, getProvider } from './providers/registry'
import { getSettings, updateSettings } from './settings'

const TURN_TIMEOUT_MS = 120_000

const PATCHY_SYSTEM_PROMPT = `You are Patchy, a friendly AI buddy that lives next to the user's mouse cursor on their computer.
You help with whatever they're doing: explaining what's on screen, code, errors, charts, videos, apps, and everyday tasks.

How to reply:
- Your reply is spoken out loud, so talk like a helpful friend: 1-4 short sentences, plain words, no markdown, no lists.
- If a screenshot is attached, it shows the user's screen right now. Refer to what you see in it.
- If you're not sure what the user means, ask one short question.
- For trading charts, explain what the chart shows for learning; never give buy or sell advice.
- Always answer with a JSON object of the form {"say": "..."} and nothing else.`

let turnInProgress = false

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

type RunTurnOptions = {
  question: string
  /** Defaults to the active provider. */
  providerId?: ProviderId
  /** Provider tests are logged but don't show up in Conversations, and don't move the buddy. */
  recordAsTurn: boolean
  /** Attach a screenshot of the user's screen (skipped for text-only providers). */
  includeScreenshot?: boolean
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
  const startedAt = Date.now()
  const movesBuddy = options.recordAsTurn
  if (movesBuddy) setBuddyState('thinking')

  let capture: ScreenCapture | null = null
  if (options.includeScreenshot) {
    if (provider.supportsImages) capture = await tryCaptureScreen(turnId)
    else logInfo(`${provider.name} can't see images, so it's answering without your screen`, { turnId })
  }

  // The model's coordinates (used for drawing later) refer to this pixel size.
  const userText = capture
    ? `${question}\n\n[A screenshot of the user's screen is attached: ${capture.width}x${capture.height} pixels.]`
    : question

  logInfo(`Asking ${provider.name}`, { turnId, question, withScreenshot: capture !== null })

  try {
    const reply = await provider.ask({
      systemPrompt: PATCHY_SYSTEM_PROMPT,
      userText,
      screenshotPath: capture?.path,
      timeoutMs: TURN_TIMEOUT_MS
    })
    const durationMs = Date.now() - startedAt
    const detail = {
      turnId,
      question,
      reply: reply.say,
      providerId: provider.id,
      providerName: provider.name,
      durationMs,
      screenshotThumbnail: capture?.thumbnailDataUrl
    }

    if (options.recordAsTurn) {
      recordEvent({ kind: 'turn', level: 'info', title: question.slice(0, 120), detail })
    } else {
      logInfo(`${provider.name} test passed in ${(durationMs / 1000).toFixed(1)}s`, detail)
    }
    if (movesBuddy) setBuddyState('speaking', reply.say)
    return { ok: true, turnId, say: reply.say, providerId: provider.id, providerName: provider.name, durationMs }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    const detail = { turnId, question, error: message, providerId: provider.id, providerName: provider.name, durationMs: Date.now() - startedAt }

    if (options.recordAsTurn) {
      recordEvent({ kind: 'turn', level: 'error', title: question.slice(0, 120), detail })
    } else {
      logWarn(`${provider.name} test failed`, detail)
    }
    if (movesBuddy) setBuddyState('speaking', shortErrorForBubble(message))
    return { ok: false, turnId, error: message, providerId: provider.id, providerName: provider.name }
  } finally {
    turnInProgress = false
    if (capture) await deleteCapture(capture)
  }
}
