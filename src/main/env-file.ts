import { app } from 'electron'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

let valuesFromEnvFile: Record<string, string> | null = null

/** Parses KEY=value lines; quotes are stripped, comments and blank lines skipped. */
function parseEnvFile(text: string): Record<string, string> {
  const values: Record<string, string> = {}
  for (const line of text.split('\n')) {
    const match = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/)
    if (match) values[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2')
  }
  return values
}

/**
 * Secret API keys (Wispr, Groq, Anthropic) are read when Patchy runs.
 * Looks in process.env, then candidate .env file locations (cwd, appPath, exe directory, userData).
 */
export function readSecretFromEnv(name: string): string | undefined {
  const fromProcess = process.env[name]?.trim()
  if (fromProcess) return fromProcess

  if (!valuesFromEnvFile) {
    valuesFromEnvFile = {}
    const candidateDirs = [
      process.cwd(),
      typeof app?.getAppPath === 'function' ? app.getAppPath() : '',
      typeof app?.getPath === 'function' ? app.getPath('userData') : '',
      process.resourcesPath ?? '',
      typeof process.execPath === 'string' ? dirname(process.execPath) : ''
    ].filter(Boolean)

    for (const dir of candidateDirs) {
      try {
        const envPath = join(dir, '.env')
        if (existsSync(envPath)) {
          valuesFromEnvFile = parseEnvFile(readFileSync(envPath, 'utf8'))
          break
        }
      } catch {
        // try next candidate
      }
    }
  }
  return valuesFromEnvFile[name]?.trim() || undefined
}
