import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { PATCHY_REPLY_SCHEMA, parseReplyText, textOnlyReply, toPatchyReply, type PatchyReply } from '../reply-schema'
import { findBinary } from './find-binary'
import { outputTail, runCli } from './run-cli'
import type { DetectedProviderStatus, Provider, ProviderAskRequest } from './types'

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

    const args = [
      '-p',
      '--input-format', 'stream-json',
      '--output-format', 'stream-json',
      '--verbose', // required by Claude Code for stream-json output in print mode
      '--json-schema', JSON.stringify(PATCHY_REPLY_SCHEMA),
      '--system-prompt', request.systemPrompt,
      '--tools', '', // no tools: Patchy wants a reply, not an agent
      '--no-session-persistence',
      '--permission-mode', 'dontAsk'
    ]

    const run = await runCli(binaryPath, args, {
      stdinText: await buildUserMessageLine(request),
      timeoutMs: request.timeoutMs
    })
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
  }
}
