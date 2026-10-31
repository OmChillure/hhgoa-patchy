import { app } from 'electron'
import { existsSync, readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { dirname, extname, join } from 'node:path'
import { readSecretFromEnv } from '../env-file'
import { PATCHY_REPLY_SCHEMA, parseReplyText, textOnlyReply, type PatchyReply } from '../reply-schema'
import type { DetectedProviderStatus, Provider, ProviderAskRequest } from './types'

let cachedWorkingModel: string | null = null

export function getAnthropicApiKey(): string | undefined {
  const fromEnv = readSecretFromEnv('ANTHROPIC_API_KEY')
  if (fromEnv) return fromEnv.replace(/^["']|["']$/g, '')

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
        const content = readFileSync(envPath, 'utf8')
        const match = content.match(/^\s*ANTHROPIC_API_KEY\s*=\s*(.*)$/m)
        if (match && match[1]?.trim()) {
          return match[1].trim().replace(/^["']|["']$/g, '')
        }
      }
    } catch {
      // try next candidate
    }
  }

  return undefined
}

const FALLBACK_MODELS = [
  'claude-haiku-5-5',
  'claude-sonnet-5-5',
  'claude-3-5-sonnet-20241022',
  'claude-3-5-haiku-20241022'
]

export const anthropicApiProvider: Provider = {
  id: 'anthropic-api',
  name: 'Anthropic API (Claude)',
  vendor: 'Anthropic',
  supportsImages: true,
  installCommand: {
    posix: 'echo "Set ANTHROPIC_API_KEY in .env"',
    windows: 'Write-Host "Set ANTHROPIC_API_KEY in .env"'
  },
  loginCommand: 'https://console.anthropic.com/settings/keys',

  async detect(): Promise<DetectedProviderStatus> {
    const base = { id: this.id, name: this.name, vendor: this.vendor, supportsImages: this.supportsImages }
    const key = getAnthropicApiKey()
    if (!key) {
      return {
        ...base,
        installed: true,
        loggedIn: false,
        problem: 'No ANTHROPIC_API_KEY found in .env. Add your key to use the direct Anthropic Claude API.'
      }
    }

    try {
      const res = await fetch('https://api.anthropic.com/v1/models', {
        headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' }
      })

      if (!res.ok) {
        return {
          ...base,
          installed: true,
          loggedIn: false,
          problem: `ANTHROPIC_API_KEY error (${res.status}): Please check the key in .env.`
        }
      }

      const body = (await res.json()) as { data?: { id: string }[] }
      const availableModels = body.data?.map((m) => m.id) ?? []
      const preferred =
        availableModels.find((id) => id.includes('haiku-5') || id.includes('sonnet-5') || id.includes('sonnet-4') || id.includes('3-5-sonnet')) ??
        availableModels[0] ??
        FALLBACK_MODELS[0]

      cachedWorkingModel = preferred
      const last4 = key.slice(-4)
      return {
        ...base,
        installed: true,
        loggedIn: true,
        account: `API Key (••••${last4}) · ${preferred}`
      }
    } catch {
      // Offline fallback
      cachedWorkingModel = FALLBACK_MODELS[0]
      const last4 = key.slice(-4)
      return {
        ...base,
        installed: true,
        loggedIn: true,
        account: `API Key (••••${last4})`
      }
    }
  },

  async ask(request: ProviderAskRequest): Promise<PatchyReply> {
    const key = getAnthropicApiKey()
    if (!key) throw new Error('ANTHROPIC_API_KEY is not set in .env')

    const model = cachedWorkingModel ?? FALLBACK_MODELS[0]

    const content: unknown[] = []
    if (request.screenshotPath) {
      const imageBytes = await readFile(request.screenshotPath)
      const mediaType = extname(request.screenshotPath).toLowerCase() === '.png' ? 'image/png' : 'image/jpeg'
      content.push({
        type: 'image',
        source: {
          type: 'base64',
          media_type: mediaType,
          data: imageBytes.toString('base64')
        }
      })
    }

    content.push({
      type: 'text',
      text: `${request.userText}\n\nReturn ONLY a single valid JSON object strictly matching this schema:\n${JSON.stringify(PATCHY_REPLY_SCHEMA)}`
    })

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        model,
        max_tokens: 1500,
        system: request.systemPrompt,
        messages: [{ role: 'user', content }]
      })
    })

    if (!response.ok) {
      const err = (await response.json().catch(() => ({}))) as { error?: { message?: string } }
      throw new Error(`Anthropic API error (${response.status}): ${err.error?.message || response.statusText}`)
    }

    const data = (await response.json()) as { content?: { type: string; text?: string }[] }
    const textBlock = data.content?.find((c) => c.type === 'text')
    if (!textBlock?.text) throw new Error('Anthropic API returned no text in reply.')

    const reply = parseReplyText(textBlock.text)
    if (reply) return reply
    return textOnlyReply(textBlock.text)
  }
}
