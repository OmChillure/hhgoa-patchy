/** One speech-to-text service. Audio arrives as 16 kHz mono WAV (made in the renderer, see voice/to-wav.ts). */
export interface SpeechToText {
  id: 'wispr' | 'groq'
  name: string
  isConfigured(): boolean
  transcribe(wavAudio: Buffer): Promise<string>
}
