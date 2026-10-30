import { app } from 'electron'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

let valuesFromEnvFile: Record<string, string> | null = null

/** Parses KEY=value lines; quotes are stripped, comments and blank lines skipped. */
function parseEnvFile(text: string): Record<string, string> {
  const values: Record<string, string> = {}
  for (const line of text.split('\n')) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (match) values[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2')
  }
  return values
}

/**
 * Secret API keys (Wispr, Groq) are read when Patchy runs, never baked into the bundle the way
 * VITE_* values are. Order: the real environment, then the project's .env (dev only, so a packaged app
 * never reads a .env from wherever it happens to be started).
 */
export function readSecretFromEnv(name: string): string | undefined {
  const fromProcess = process.env[name]?.trim()
  if (fromProcess) return fromProcess
  if (app.isPackaged) return undefined

  if (!valuesFromEnvFile) {
    try {
      valuesFromEnvFile = parseEnvFile(readFileSync(join(app.getAppPath(), '.env'), 'utf8'))
    } catch {
      valuesFromEnvFile = {} // no .env: voice stays off
    }
  }
  return valuesFromEnvFile[name]?.trim() || undefined
}
