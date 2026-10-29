import type { TextToSpeech } from './types'

const DEFAULT_ELEVENLABS_VOICE_ID = '21m00Tcm4TlvDq8ikWAM' // Rachel

export class PatchyTextToSpeech implements TextToSpeech {
  constructor(
    private readonly getApiKey: () => string | undefined = () => process.env.ELEVENLABS_API_KEY,
    private readonly getVoiceId: () => string | undefined = () => process.env.ELEVENLABS_VOICE_ID
  ) {}

  async synthesize(text: string): Promise<{ audio: Buffer; mimeType: string } | null> {
    const apiKey = this.getApiKey()?.trim()
    if (!apiKey) return null // Fall back to OS speech synthesis

    const voiceId = this.getVoiceId()?.trim() || DEFAULT_ELEVENLABS_VOICE_ID
    const url = `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'xi-api-key': apiKey,
          'Content-Type': 'application/json',
          Accept: 'audio/mpeg'
        },
        body: JSON.stringify({
          text,
          model_id: 'eleven_turbo_v2_5',
          voice_settings: {
            stability: 0.5,
            similarity_boost: 0.75
          }
        })
      })

      if (!response.ok) {
        console.warn(`[patchy] ElevenLabs TTS failed (${response.status}), falling back to OS voice`)
        return null
      }

      const arrayBuffer = await response.arrayBuffer()
      return {
        audio: Buffer.from(arrayBuffer),
        mimeType: 'audio/mpeg'
      }
    } catch (error) {
      console.warn('[patchy] ElevenLabs TTS connection error, falling back to OS voice', error)
      return null
    }
  }
}
