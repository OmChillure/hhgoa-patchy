export interface SpeechToText {
  id: 'wispr' | 'elevenlabs'
  name: string
  isConfigured(): boolean
  transcribe(audio: Buffer, mimeType: string): Promise<string>
}

export interface TextToSpeech {
  /** Audio for the renderer to play, or null to use the OS voice (speechSynthesis) instead. */
  synthesize(text: string): Promise<{ audio: Buffer; mimeType: string } | null>
}
