import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { PATCHY_REPLY_SCHEMA, parseReplyText, textOnlyReply, type PatchyReply } from '../reply-schema'
import { findBinary } from './find-binary'
import { cliWorkFolder, outputTail, runCli } from './run-cli'
import type { DetectedProviderStatus, Provider, ProviderAskRequest } from './types'

/** The message from the last `ERROR: {...}` line Codex prints to stderr, if any. */
function findCodexError(stderr: string): string | null {
  const errorLines = stderr.split('\n').filter((line) => line.startsWith('ERROR:'))
  const lastErrorLine = errorLines.at(-1)
  if (!lastErrorLine) return null

  const errorBody = lastErrorLine.slice('ERROR:'.length).trim()
  try {
    const parsed = JSON.parse(errorBody) as { detail?: string; error?: { message?: string } }
    return parsed.error?.message ?? parsed.detail ?? errorBody
  } catch {
    return errorBody
  }
}

function modelHint(errorMessage: string): string {
  return /model/i.test(errorMessage)
    ? ' Change `model` in ~/.codex/config.toml to one your plan supports, or run `codex` once and pick a model.'
    : ''
}

export const codexCliProvider: Provider = {
  id: 'codex-cli',
  name: 'Codex',
  vendor: 'OpenAI',
  supportsImages: true,
  installCommand: {
    posix: 'npm install -g @openai/codex',
    windows: 'npm install -g @openai/codex'
  },
  loginCommand: 'codex login',

  async detect(): Promise<DetectedProviderStatus> {
    const base = { id: this.id, name: this.name, vendor: this.vendor, supportsImages: this.supportsImages }
    const binaryPath = findBinary('codex', [])
    if (!binaryPath) return { ...base, installed: false, loggedIn: false }

    try {
      const statusRun = await runCli(binaryPath, ['login', 'status'], { timeoutMs: 20_000 })
      // Prints e.g. "Logged in using ChatGPT" (to stdout or stderr depending on version).
      const statusText = `${statusRun.stdout}\n${statusRun.stderr}`.trim()
      const loggedInMatch = statusText.match(/Logged in(?: using)? ([^\n]+)/i)
      return {
        ...base,
        installed: true,
        loggedIn: statusRun.exitCode === 0 && loggedInMatch !== null,
        account: loggedInMatch?.[1]?.trim(),
        binaryPath
      }
    } catch (error) {
      return { ...base, installed: true, loggedIn: false, binaryPath, problem: `Couldn't read login status: ${String(error)}` }
    }
  },

  async ask(request: ProviderAskRequest): Promise<PatchyReply> {
    const binaryPath = findBinary('codex', [])
    if (!binaryPath) throw new Error('Codex is not installed.')

    // Codex reads the schema from a file and writes its final message to a file.
    const turnFolder = await mkdtemp(join(cliWorkFolder(), 'codex-'))
    const schemaPath = join(turnFolder, 'reply-schema.json')
    const lastMessagePath = join(turnFolder, 'last-message.txt')
    await writeFile(schemaPath, JSON.stringify(PATCHY_REPLY_SCHEMA), 'utf8')

    try {
      const args = [
        'exec',
        '--skip-git-repo-check',
        '-s', 'read-only',
        '-C', turnFolder,
        // `-i` takes several values, so it goes before other flags to keep it from eating them.
        ...(request.screenshotPath ? ['-i', request.screenshotPath] : []),
        '--output-schema', schemaPath,
        '--output-last-message', lastMessagePath,
        '-' // read the prompt from stdin
      ]

      // `codex exec` has no system prompt flag, so Patchy's instructions lead the prompt.
      const run = await runCli(binaryPath, args, {
        stdinText: `${request.systemPrompt}\n\n---\n\nUser: ${request.userText}`,
        timeoutMs: request.timeoutMs,
        cwd: turnFolder
      })
      if (run.timedOut) throw new Error(`Codex took longer than ${Math.round(request.timeoutMs / 1000)}s.`)

      let lastMessage = ''
      try {
        lastMessage = await readFile(lastMessagePath, 'utf8')
      } catch {
        throw new Error(`Codex returned no reply (exit ${run.exitCode}). ${outputTail(run.stderr || run.stdout)}`)
      }

      const reply = parseReplyText(lastMessage)
      if (reply) return reply
      if (lastMessage.trim()) return textOnlyReply(lastMessage)

      // Codex writes an empty last message when the request fails; the reason is in an `ERROR:` line.
      const codexError = findCodexError(run.stderr)
      if (codexError) throw new Error(`Codex error: ${codexError}${modelHint(codexError)}`)
      throw new Error(`Codex replied with nothing (exit ${run.exitCode}). ${outputTail(run.stderr, 400)}`)
    } finally {
      await rm(turnFolder, { recursive: true, force: true })
    }
  }
}
