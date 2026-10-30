import { readSecretFromEnv } from '../env-file'
import type { SpeechToText } from './types'

// Groq Whisper (https://console.groq.com/docs/speech-to-text, checked 2026-10-30): OpenAI-style multipart
// `file` + `model`, Bearer key, reply { text }. 25 MB upload limit on the free tier.
const GROQ_TRANSCRIBE_URL = 'https://api.groq.com/openai/v1/audio/transcriptions'
// Turbo: much faster and cheaper than whisper-large-v3, which matters more for a spoken question than the last bit of accuracy.
const MODEL = 'whisper-large-v3-turbo'
const REQUEST_TIMEOUT_MS = 30_000
// Whisper's prompt steers spelling of unusual words (max 224 tokens).
const SPELLING_PROMPT = 'A question to Patchy, a screen assistant, about Claude, Codex, Grok, Swiggy or Zomato.'

export const groqSpeechToText: SpeechToText = {
  id: 'groq',
  name: 'Groq Whisper',

  isConfigured: () => Boolean(readSecretFromEnv('GROQ_API_KEY')),

  async transcribe(wavAudio) {
    const apiKey = readSecretFromEnv('GROQ_API_KEY')
    if (!apiKey) throw new Error('GROQ_API_KEY is not set.')

    const form = new FormData()
    form.append('file', new Blob([new Uint8Array(wavAudio)], { type: 'audio/wav' }), 'question.wav')
    form.append('model', MODEL)
    form.append('language', 'en')
    form.append('prompt', SPELLING_PROMPT)
    form.append('response_format', 'json')
    form.append('temperature', '0')

    const response = await fetch(GROQ_TRANSCRIBE_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    })

    if (response.status === 401 || response.status === 403) throw new Error('Groq rejected the API key (GROQ_API_KEY).')
    if (response.status === 429) throw new Error('Groq rate limit reached. Wait a moment and try again.')
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null
      throw new Error(`Groq failed (${response.status}): ${body?.error?.message ?? response.statusText}`)
    }

    const result = (await response.json()) as { text?: unknown }
    if (typeof result.text !== 'string') throw new Error('Groq sent back no text.')
    return result.text.trim()
  }
}
