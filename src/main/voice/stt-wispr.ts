import type { SpeechToText } from './types'

export class WisprSpeechToText implements SpeechToText {
  readonly id = 'wispr' as const
  readonly name = 'Wispr Flow'

  constructor(private readonly getApiKey: () => string | undefined = () => process.env.WISPR_API_KEY) {}

  isConfigured(): boolean {
    const key = this.getApiKey()
    return typeof key === 'string' && key.trim().length > 0
  }

  async transcribe(audio: Buffer, mimeType: string): Promise<string> {
    const apiKey = this.getApiKey()?.trim()
    if (!apiKey) {
      throw new Error('Wispr key missing. Add WISPR_API_KEY in Settings or your .env file.')
    }

    const ext = mimeType.includes('wav') ? 'wav' : mimeType.includes('mp4') ? 'm4a' : 'webm'
    const blob = new Blob([new Uint8Array(audio)], { type: mimeType })
    const formData = new FormData()
    formData.append('file', blob, `audio.${ext}`)

    let response: Response
    try {
      response = await fetch('https://api.wisprflow.ai/api/v1/transcribe', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`
        },
        body: formData
      })
    } catch (error) {
      throw new Error(`Wispr connection failed: ${error instanceof Error ? error.message : String(error)}`)
    }

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new Error('Wispr API key is invalid or unauthorized.')
      }
      if (response.status === 429) {
        throw new Error('Wispr rate limit or quota exceeded.')
      }
      const errText = await response.text().catch(() => '')
      throw new Error(`Wispr transcription failed (${response.status}): ${errText || response.statusText}`)
    }

    const data = (await response.json()) as { text?: string; transcription?: string }
    const text = data.text ?? data.transcription
    if (typeof text !== 'string') {
      throw new Error('Wispr returned an unexpected response format.')
    }

    return text.trim()
  }
}
