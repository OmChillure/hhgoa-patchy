import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { PATCHY_REPLY_SCHEMA, parseReplyText, textOnlyReply, toPatchyReply, type PatchyReply } from '../reply-schema'
import { findBinary } from './find-binary'
import { outputTail, runCli, startCli, type StartedCli } from './run-cli'
import type { DetectedProviderStatus, Provider, ProviderAskRequest } from './types'

/**
 * Sonnet 5.5 at high effort: as precise as Opus at pointing on screen in our tests, and quicker (2026-10-30:
 * guide step on github.com/new boxed the right field either way).
 */
const CLAUDE_MODEL = 'claude-sonnet-5-5'
const CLAUDE_EFFORT = 'high'

/** A pre-started Claude Code waiting this long unused is stopped; the next question starts a fresh one. */
const READY_CLI_IDLE_MS = 10 * 60 * 1000
/** Normal answers and guide steps use different instructions, so at most one ready CLI for each. */
const MAX_READY_CLIS = 2

type ReadyCli = { binaryPath: string; cli: StartedCli; idleTimer: NodeJS.Timeout }

/** Claude Code processes started ahead of time, by system prompt, each used for exactly one question. */
const readyClis = new Map<string, ReadyCli>()

function askArgs(systemPrompt: string): string[] {
  return [
    '-p',
    '--input-format', 'stream-json',
    '--output-format', 'stream-json',
    '--verbose', // required by Claude Code for stream-json output in print mode
    '--json-schema', JSON.stringify(PATCHY_REPLY_SCHEMA),
    '--system-prompt', systemPrompt,
    '--model', CLAUDE_MODEL,
    '--effort', CLAUDE_EFFORT,
    '--tools', '', // no tools: Patchy wants a reply, not an agent
    '--no-session-persistence',
    '--permission-mode', 'dontAsk'
  ]
}

function discardReadyCli(systemPrompt: string): void {
  const ready = readyClis.get(systemPrompt)
  if (!ready) return
  clearTimeout(ready.idleTimer)
  ready.cli.kill()
  readyClis.delete(systemPrompt)
}

/**
 * Starts Claude Code for the next question now, so its few seconds of startup (Node, login check, settings)
 * happen while the user is still typing or reading. Each question still gets a fresh process: no history,
 * no slowdown from earlier screenshots.
 */
function prepareCli(binaryPath: string, systemPrompt: string): void {
  const existing = readyClis.get(systemPrompt)
  if (existing && existing.binaryPath === binaryPath && existing.cli.isRunning()) return
  discardReadyCli(systemPrompt)
  if (readyClis.size >= MAX_READY_CLIS) discardReadyCli(readyClis.keys().next().value as string)
  const idleTimer = setTimeout(() => discardReadyCli(systemPrompt), READY_CLI_IDLE_MS)
  readyClis.set(systemPrompt, { binaryPath, cli: startCli(binaryPath, askArgs(systemPrompt)), idleTimer })
}

/** The ready CLI for this prompt if there is a healthy one, otherwise a cold start. */
function takeCli(binaryPath: string, systemPrompt: string): StartedCli {
  const ready = readyClis.get(systemPrompt)
  if (ready && ready.binaryPath === binaryPath && ready.cli.isRunning()) {
    clearTimeout(ready.idleTimer)
    readyClis.delete(systemPrompt)
    return ready.cli
  }
  discardReadyCli(systemPrompt)
  return startCli(binaryPath, askArgs(systemPrompt))
}

type ClaudeAuthStatus = {
  loggedIn?: boolean
  authMethod?: string
  email?: string
  subscriptionType?: string
}

type ClaudeStreamResult = {
  type: 'result'
  subtype?: string
  is_error?: boolean
  result?: string
  structured_output?: unknown
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

async function buildUserMessageLine(request: ProviderAskRequest): Promise<string> {
  const content: unknown[] = []
  if (request.screenshotPath) {
    const imageBytes = await readFile(request.screenshotPath)
    const mediaType = extname(request.screenshotPath).toLowerCase() === '.png' ? 'image/png' : 'image/jpeg'
    content.push({ type: 'image', source: { type: 'base64', media_type: mediaType, data: imageBytes.toString('base64') } })
  }
  content.push({ type: 'text', text: request.userText })
  return JSON.stringify({ type: 'user', message: { role: 'user', content } }) + '\n'
}

function findResultLine(stdout: string): ClaudeStreamResult | null {
  const lines = stdout.split('\n').filter((line) => line.trim() !== '')
  for (let index = lines.length - 1; index >= 0; index--) {
    try {
      const parsed = JSON.parse(lines[index]) as { type?: string }
      if (parsed.type === 'result') return parsed as ClaudeStreamResult
    } catch {
      // not a JSON line
    }
  }
  return null
}

export const claudeCliProvider: Provider = {
  id: 'claude-cli',
  name: 'Claude Code',
  vendor: 'Anthropic',
  supportsImages: true,
  installCommand: {
    posix: 'curl -fsSL https://claude.ai/install.sh | bash',
    windows: 'irm https://claude.ai/install.ps1 | iex'
  },
  loginCommand: 'claude auth login',

  async detect(): Promise<DetectedProviderStatus> {
    const base = { id: this.id, name: this.name, vendor: this.vendor, supportsImages: this.supportsImages }
    const binaryPath = findBinary('claude', [])
    if (!binaryPath) return { ...base, installed: false, loggedIn: false }

    try {
      const statusRun = await runCli(binaryPath, ['auth', 'status', '--json'], { timeoutMs: 20_000 })
      const status = JSON.parse(statusRun.stdout) as ClaudeAuthStatus
      const plan = status.subscriptionType ? capitalize(status.subscriptionType) : status.authMethod
      const account = [plan, status.email].filter(Boolean).join(' · ')
      return { ...base, installed: true, loggedIn: status.loggedIn === true, account: account || undefined, binaryPath }
    } catch (error) {
      return { ...base, installed: true, loggedIn: false, binaryPath, problem: `Couldn't read login status: ${String(error)}` }
    }
  },

  async ask(request: ProviderAskRequest): Promise<PatchyReply> {
    const binaryPath = findBinary('claude', [])
    if (!binaryPath) throw new Error('Claude Code is not installed.')

    const userMessage = await buildUserMessageLine(request)
    const run = await takeCli(binaryPath, request.systemPrompt).finish(userMessage, request.timeoutMs)
    // Ready for the next question with the same instructions (the next guide step, a follow-up).
    prepareCli(binaryPath, request.systemPrompt)
    if (run.timedOut) throw new Error(`Claude Code took longer than ${Math.round(request.timeoutMs / 1000)}s.`)

    const result = findResultLine(run.stdout)
    if (!result) throw new Error(`Claude Code returned no result. ${outputTail(run.stderr || run.stdout)}`)
    if (result.is_error || result.subtype !== 'success') {
      throw new Error(`Claude Code error: ${result.result ?? result.subtype ?? 'unknown'}`)
    }

    const reply = toPatchyReply(result.structured_output) ?? parseReplyText(result.result ?? '')
    if (reply) return reply
    if (result.result?.trim()) return textOnlyReply(result.result)
    throw new Error('Claude Code replied with nothing.')
  },

  warmUp(systemPrompt: string): void {
    const binaryPath = findBinary('claude', [])
    if (binaryPath) prepareCli(binaryPath, systemPrompt)
  },

  coolDown(): void {
    for (const systemPrompt of [...readyClis.keys()]) discardReadyCli(systemPrompt)
  }
}
