import { existsSync } from 'node:fs'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { parseReplyText, textOnlyReply, type PatchyReply } from '../reply-schema'
import { findBinary } from './find-binary'
import { cliWorkFolder, outputTail, runCli } from './run-cli'
import type { DetectedProviderStatus, Provider, ProviderAskRequest } from './types'

function grokHomeFolder(): string {
  return process.env.GROK_HOME ?? join(homedir(), '.grok')
}

function findGrokBinary(): string | null {
  return findBinary('grok', [join(grokHomeFolder(), 'bin', 'grok')])
}

export const grokCliProvider: Provider = {
  id: 'grok-cli',
  name: 'Grok',
  vendor: 'xAI',
  // The Grok CLI has no image input yet, so Grok answers without seeing the screen.
  supportsImages: false,
  installCommand: {
    posix: 'curl -fsSL https://x.ai/cli/install.sh | bash',
    windows: 'irm https://x.ai/cli/install.ps1 | iex'
  },
  loginCommand: 'grok login',

  async detect(): Promise<DetectedProviderStatus> {
    const base = { id: this.id, name: this.name, vendor: this.vendor, supportsImages: this.supportsImages }
    const binaryPath = findGrokBinary()
    if (!binaryPath) return { ...base, installed: false, loggedIn: false }

    // The Grok CLI has no status command, and a leftover auth.json can hold an expired session.
    // `grok models` needs no model call and says "You are not authenticated." when logged out.
    try {
      const modelsRun = await runCli(binaryPath, ['models'], { timeoutMs: 20_000 })
      const output = `${modelsRun.stdout}\n${modelsRun.stderr}`
      const loggedIn = modelsRun.exitCode === 0 && !/not (authenticated|signed in)/i.test(output)
      const defaultModel = output.match(/Default model:\s*(\S+)/i)?.[1]
      return {
        ...base,
        installed: true,
        loggedIn,
        account: loggedIn && defaultModel ? `Default model ${defaultModel}` : undefined,
        binaryPath,
        problem: !loggedIn && existsSync(join(grokHomeFolder(), 'auth.json')) ? 'Your Grok login has expired. Log in again.' : undefined
      }
    } catch (error) {
      return { ...base, installed: true, loggedIn: false, binaryPath, problem: `Couldn't check Grok login: ${String(error)}` }
    }
  },

  async ask(request: ProviderAskRequest): Promise<PatchyReply> {
    const binaryPath = findGrokBinary()
    if (!binaryPath) throw new Error('Grok is not installed.')

    // Same flags as fleet-host's grok_argv: prompt from a file, plain output, one turn, no tools.
    const turnFolder = await mkdtemp(join(cliWorkFolder(), 'grok-'))
    const promptPath = join(turnFolder, 'prompt.txt')
    await writeFile(
      promptPath,
      `${request.systemPrompt}\n\n(You cannot see the user's screen in this conversation.)\n\n---\n\nUser: ${request.userText}`,
      'utf8'
    )

    try {
      const args = ['--prompt-file', promptPath, '--output-format', 'plain', '--permission-mode', 'dontAsk', '--max-turns', '1']
      const run = await runCli(binaryPath, args, { timeoutMs: request.timeoutMs, cwd: turnFolder })
      if (run.timedOut) throw new Error(`Grok took longer than ${Math.round(request.timeoutMs / 1000)}s.`)
      if (run.exitCode !== 0 && !run.stdout.trim()) {
        throw new Error(`Grok failed (exit ${run.exitCode}). ${outputTail(run.stderr)}`)
      }

      const reply = parseReplyText(run.stdout)
      if (reply) return reply
      if (run.stdout.trim()) return textOnlyReply(run.stdout)
      throw new Error('Grok replied with nothing.')
    } finally {
      await rm(turnFolder, { recursive: true, force: true })
    }
  }
}
