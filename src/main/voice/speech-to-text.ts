import type { TranscribeResult, VoiceStatus } from '../../shared/voice'
import { logInfo, logWarn } from '../events'
import { groqSpeechToText } from './stt-groq'
import { wisprSpeechToText } from './stt-wispr'
import type { SpeechToText } from './types'

/** Wispr Flow first (CLAUDE.md "Voice"), Groq Whisper as the fallback. */
const servicesInOrder: SpeechToText[] = [wisprSpeechToText, groqSpeechToText]

// Wispr and Groq's free tier both cap uploads at 25 MB (about 13 minutes of 16 kHz WAV).
const MAX_AUDIO_BYTES = 25 * 1024 * 1024
const WAV_HEADER = Buffer.from('RIFF')

function configuredServices(): SpeechToText[] {
  return servicesInOrder.filter((service) => service.isConfigured())
}

export function getVoiceStatus(): VoiceStatus {
  const [primary, fallback] = configuredServices()
  return { available: Boolean(primary), providerName: primary?.name, fallbackName: fallback?.name }
}

export async function transcribe(audio: ArrayBuffer): Promise<TranscribeResult> {
  const services = configuredServices()
  if (services.length === 0) return { ok: false, error: 'Voice is off: add WISPR_API_KEY or GROQ_API_KEY to .env.' }

  const wavAudio = Buffer.from(audio)
  if (wavAudio.length > MAX_AUDIO_BYTES) return { ok: false, error: 'That recording is too long. Keep questions under a few minutes.' }
  if (!wavAudio.subarray(0, 4).equals(WAV_HEADER)) return { ok: false, error: 'The recording was not a WAV file.' }

  const failures: string[] = []
  for (const [index, service] of services.entries()) {
    const startedAt = Date.now()
    try {
      const text = await service.transcribe(wavAudio)
      const durationMs = Date.now() - startedAt
      logInfo(`Heard you with ${service.name} in ${(durationMs / 1000).toFixed(1)}s`, { characters: text.length })
      return { ok: true, text, providerName: service.name, durationMs }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      failures.push(`${service.name}: ${message}`)
      logWarn(`${service.name} couldn't transcribe${index < services.length - 1 ? ', trying the next one' : ''}`, { error: message })
    }
  }
  return { ok: false, error: failures.join(' · ') }
}
