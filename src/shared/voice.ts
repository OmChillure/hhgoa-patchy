export type VoiceStatus = {
  /** True when at least one speech-to-text key (Wispr or Groq) is set. */
  available: boolean
  /** e.g. "Wispr Flow", tried first. */
  providerName?: string
  /** e.g. "Groq Whisper", tried if the first one fails. */
  fallbackName?: string
  /** Set by the ask box when main doesn't answer (it predates the voice code): Patchy needs a restart. */
  needsRestart?: boolean
}

export type TranscribeResult =
  | { ok: true; text: string; providerName: string; durationMs: number }
  | { ok: false; error: string }
