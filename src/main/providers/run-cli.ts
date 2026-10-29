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

export function runCli(binaryPath: string, args: string[], options: CliRunOptions): Promise<CliRunResult> {
  return new Promise((resolve, reject) => {
    const startedAt = Date.now()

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
    let timedOut = false

    child.stdout.on('data', (chunk: Buffer) => {
      if (stdout.length < MAX_CAPTURED_OUTPUT_CHARS) stdout += chunk.toString('utf8')
    })
    child.stderr.on('data', (chunk: Buffer) => {
      if (stderr.length < MAX_CAPTURED_OUTPUT_CHARS) stderr += chunk.toString('utf8')
    })

    const timeoutTimer = setTimeout(() => {
      timedOut = true
      child.kill()
    }, options.timeoutMs)

    child.on('error', (error) => {
      clearTimeout(timeoutTimer)
      reject(error)
    })

    child.on('close', (exitCode) => {
      clearTimeout(timeoutTimer)
      resolve({ stdout, stderr, exitCode, durationMs: Date.now() - startedAt, timedOut })
    })

    // Prompts go on stdin, not argv: Windows caps a command line at about 8k characters.
    child.stdin.on('error', () => {}) // the CLI may exit before reading everything
    child.stdin.end(options.stdinText ?? '')
  })
}

/** Last part of stderr/stdout for error messages and logs. */
export function outputTail(text: string, maxChars = 1500): string {
  const trimmed = text.trim()
  return trimmed.length > maxChars ? '…' + trimmed.slice(-maxChars) : trimmed
}
