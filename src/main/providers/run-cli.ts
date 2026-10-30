import { app } from 'electron'
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { delimiter, dirname, join } from 'node:path'

export type CliRunResult = {
  stdout: string
  stderr: string
  exitCode: number | null
  durationMs: number
  timedOut: boolean
}

export type CliRunOptions = {
  stdinText?: string
  timeoutMs: number
  cwd?: string
}

const MAX_CAPTURED_OUTPUT_CHARS = 5_000_000

/**
 * A scratch folder to run CLIs in. Keeps them away from any project folder, so Claude Code
 * doesn't pick up a project's CLAUDE.md and Codex doesn't think it's working in a repo.
 */
export function cliWorkFolder(): string {
  const folder = join(app.getPath('temp'), 'patchy-cli')
  mkdirSync(folder, { recursive: true })
  return folder
}

/** A CLI that has been started but not given its prompt yet (see `startCli`). */
export type StartedCli = {
  /** Sends the prompt on stdin, closes it and waits for the CLI to finish. The timeout starts now. */
  finish: (stdinText: string, timeoutMs: number) => Promise<CliRunResult>
  /** False once it has exited (crashed, killed, or finished). */
  isRunning: () => boolean
  kill: () => void
}

/**
 * Starts a CLI without giving it its prompt yet. Node CLIs spend seconds starting up (loading, login check,
 * settings) before they even read stdin, so starting one ahead of time takes that off the user's wait.
 */
export function startCli(binaryPath: string, args: string[], options: { cwd?: string } = {}): StartedCli {
  const childEnvironment = { ...process.env }
  // Inside VS Code this leaks into children and would make Electron-based CLIs act as plain Node.
  delete childEnvironment.ELECTRON_RUN_AS_NODE
  // Node-based CLIs (`#!/usr/bin/env node`) need their own folder on PATH to find `node`
  // when Patchy was started from the app menu instead of a terminal.
  childEnvironment.PATH = [dirname(binaryPath), childEnvironment.PATH ?? ''].join(delimiter)

  const child = spawn(binaryPath, args, {
    cwd: options.cwd ?? cliWorkFolder(),
    env: childEnvironment,
    // Windows can only run npm's .cmd shims through the shell.
    shell: process.platform === 'win32' && /\.(cmd|bat)$/i.test(binaryPath),
    windowsHide: true,
    stdio: ['pipe', 'pipe', 'pipe']
  })

  let stdout = ''
  let stderr = ''
  let hasExited = false
  child.stdout.on('data', (chunk: Buffer) => {
    if (stdout.length < MAX_CAPTURED_OUTPUT_CHARS) stdout += chunk.toString('utf8')
  })
  child.stderr.on('data', (chunk: Buffer) => {
    if (stderr.length < MAX_CAPTURED_OUTPUT_CHARS) stderr += chunk.toString('utf8')
  })
  const exited = new Promise<number | null>((resolve, reject) => {
    child.on('error', (error) => {
      hasExited = true
      reject(error)
    })
    child.on('close', (exitCode) => {
      hasExited = true
      resolve(exitCode)
    })
  })
  exited.catch(() => {}) // reported by finish(); a pre-started CLI that dies unused is simply replaced
  child.stdin.on('error', () => {}) // the CLI may exit before reading everything

  return {
    isRunning: () => !hasExited,
    kill: () => {
      if (!hasExited) child.kill()
    },
    finish: async (stdinText, timeoutMs) => {
      const startedAt = Date.now()
      let timedOut = false
      const timeoutTimer = setTimeout(() => {
        timedOut = true
        child.kill()
      }, timeoutMs)
      // Prompts go on stdin, not argv: Windows caps a command line at about 8k characters.
      child.stdin.end(stdinText)
      try {
        const exitCode = await exited
        return { stdout, stderr, exitCode, durationMs: Date.now() - startedAt, timedOut }
      } finally {
        clearTimeout(timeoutTimer)
      }
    }
  }
}

export function runCli(binaryPath: string, args: string[], options: CliRunOptions): Promise<CliRunResult> {
  return startCli(binaryPath, args, { cwd: options.cwd }).finish(options.stdinText ?? '', options.timeoutMs)
}

/** Last part of stderr/stdout for error messages and logs. */
export function outputTail(text: string, maxChars = 1500): string {
  const trimmed = text.trim()
  return trimmed.length > maxChars ? '…' + trimmed.slice(-maxChars) : trimmed
}
