import type { SpeechToText } from './types'

export class ElevenLabsSpeechToText implements SpeechToText {
  readonly id = 'elevenlabs' as const
  readonly name = 'ElevenLabs Scribe'

  constructor(private readonly getApiKey: () => string | undefined = () => process.env.ELEVENLABS_API_KEY) {}

  isConfigured(): boolean {
    const key = this.getApiKey()
    return typeof key === 'string' && key.trim().length > 0
  }

  async transcribe(audio: Buffer, mimeType: string): Promise<string> {
    const apiKey = this.getApiKey()?.trim()
    if (!apiKey) {
      throw new Error('ElevenLabs key missing. Add ELEVENLABS_API_KEY in Settings or your .env file.')
    }

    const ext = mimeType.includes('wav') ? 'wav' : mimeType.includes('mp4') ? 'm4a' : 'webm'
    const blob = new Blob([new Uint8Array(audio)], { type: mimeType })
    const formData = new FormData()
    formData.append('file', blob, `audio.${ext}`)
    formData.append('model_id', 'scribe_v1')

    let response: Response
    try {
      response = await fetch('https://api.elevenlabs.io/v1/speech-to-text', {
        method: 'POST',
        headers: {
          'xi-api-key': apiKey
        },
        body: formData
      })
    } catch (error) {
      throw new Error(`ElevenLabs connection failed: ${error instanceof Error ? error.message : String(error)}`)
    }

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new Error('ElevenLabs API key is invalid or unauthorized.')
      }
      if (response.status === 429) {
        throw new Error('ElevenLabs quota or rate limit exceeded.')
      }
      const errText = await response.text().catch(() => '')
      throw new Error(`ElevenLabs transcription failed (${response.status}): ${errText || response.statusText}`)
    }

    const data = (await response.json()) as { text?: string }
    if (typeof data.text !== 'string') {
      throw new Error('ElevenLabs returned an unexpected response format.')
    }

    return data.text.trim()
  }
}
