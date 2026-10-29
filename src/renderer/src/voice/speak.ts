export type AudioPayload = {
  audio: ArrayBuffer
  mimeType: string
}

let loggedNoVoicesWarning = false

/**
 * Plays the provided audio buffer, or falls back to browser OS speechSynthesis.
 * Resolves when speech or playback finishes.
 */
export function speak(textOrAudio: string | AudioPayload): Promise<void> {
  return new Promise((resolve) => {
    if (typeof textOrAudio !== 'string') {
      try {
        const blob = new Blob([textOrAudio.audio], { type: textOrAudio.mimeType })
        const url = URL.createObjectURL(blob)
        const audio = new Audio(url)

        const cleanup = (): void => {
          URL.revokeObjectURL(url)
          resolve()
        }

        audio.onended = cleanup
        audio.onerror = () => {
          console.warn('[patchy] Audio playback failed')
          cleanup()
        }

        audio.play().catch((err) => {
          console.warn('[patchy] audio.play() was interrupted or prevented', err)
          cleanup()
        })
        return
      } catch (err) {
        console.warn('[patchy] Failed to play audio, skipping', err)
        resolve()
        return
      }
    }

    // OS voice fallback (speechSynthesis)
    if (!('speechSynthesis' in window)) {
      console.warn('[patchy] SpeechSynthesis not supported in this environment')
      resolve()
      return
    }

    const text = textOrAudio.trim()
    if (!text) {
      resolve()
      return
    }

    window.speechSynthesis.cancel() // Stop any ongoing speech

    const voices = window.speechSynthesis.getVoices()
    if (voices.length === 0 && !loggedNoVoicesWarning) {
      loggedNoVoicesWarning = true
      console.warn('[patchy] No speech synthesis voices found (on Linux, ensure speech-dispatcher is installed)')
    }

    const utterance = new SpeechSynthesisUtterance(text)
    utterance.rate = 1.0
    utterance.pitch = 1.0

    utterance.onend = () => resolve()
    utterance.onerror = (e) => {
      console.warn('[patchy] SpeechSynthesis error:', e.error)
      resolve()
    }

    window.speechSynthesis.speak(utterance)
  })
}
