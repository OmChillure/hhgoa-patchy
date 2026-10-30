import { readSecretFromEnv } from '../env-file'
import type { SpeechToText } from './types'

// Wispr Flow REST API v2 (https://api-docs.wisprflow.ai/rest_api_transcribe, OpenAPI rest_api_v2.yaml,
// checked 2026-10-30): JSON body with base64 16 kHz PCM16 WAV, Bearer API key, reply { text }.
const WISPR_TRANSCRIBE_URL = 'https://platform-api.wisprflow.ai/api/v1/dash/api'
const REQUEST_TIMEOUT_MS = 30_000

// Words Wispr would otherwise mishear when people talk to Patchy.
const DICTIONARY = ['Patchy', 'Claude', 'Codex', 'Grok', 'Swiggy', 'Zomato']

export const wisprSpeechToText: SpeechToText = {
  id: 'wispr',
  name: 'Wispr Flow',

  isConfigured: () => Boolean(readSecretFromEnv('WISPR_API_KEY')),

  async transcribe(wavAudio) {
    const apiKey = readSecretFromEnv('WISPR_API_KEY')
    if (!apiKey) throw new Error('WISPR_API_KEY is not set.')

    const response = await fetch(WISPR_TRANSCRIBE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        audio: wavAudio.toString('base64'),
        language: ['en'],
        // "ai": the user is prompting an assistant, so Flow formats it as a question, not an email.
        context: { app: { type: 'ai' }, dictionary_context: DICTIONARY }
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    })

    if (response.status === 401 || response.status === 403) throw new Error('Wispr rejected the API key (WISPR_API_KEY).')
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { detail?: string } | null
      throw new Error(`Wispr failed (${response.status}): ${body?.detail ?? response.statusText}`)
    }

    const result = (await response.json()) as { text?: unknown }
    if (typeof result.text !== 'string') throw new Error('Wispr sent back no text.')
    return result.text.trim()
  }
}
