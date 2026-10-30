import { useCallback, useEffect, useRef, useState } from 'react'

export type MicRecorder = {
  isRecording: boolean
  /** 0..1 loudness, for the listening animation. */
  level: number
  start: () => Promise<void>
  /** Stops and returns the recording (null if nothing was recorded). */
  finish: () => Promise<Blob | null>
  /** Stops and throws the recording away. */
  cancel: () => void
}

function describeMicError(error: unknown): string {
  const name = (error as { name?: string })?.name
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'Microphone access was blocked. Allow it in your system settings.'
  if (name === 'NotFoundError') return 'No microphone found.'
  if (name === 'NotReadableError') return 'The microphone is busy in another app.'
  return `Couldn't use the microphone: ${error instanceof Error ? error.message : String(error)}`
}

/** Records the microphone with MediaRecorder (adapted from the 0xrish branch's recorder). */
export function useMicRecorder(): MicRecorder {
  const [isRecording, setIsRecording] = useState(false)
  const [level, setLevel] = useState(0)
  const session = useRef<{ stream: MediaStream; recorder: MediaRecorder; chunks: Blob[]; audioContext: AudioContext; frame: number } | null>(null)
  // Bumped by every start/cancel, so a slow microphone permission can't revive a cancelled recording.
  const generation = useRef(0)

  const release = useCallback((): void => {
    const current = session.current
    session.current = null
    if (!current) return
    cancelAnimationFrame(current.frame)
    current.stream.getTracks().forEach((track) => track.stop())
    void current.audioContext.close()
    setIsRecording(false)
    setLevel(0)
  }, [])

  const start = useCallback(async (): Promise<void> => {
    if (session.current) return
    const myGeneration = ++generation.current
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
    } catch (error) {
      throw new Error(describeMicError(error))
    }
    if (myGeneration !== generation.current) {
      stream.getTracks().forEach((track) => track.stop()) // cancelled while asking for the mic
      return
    }

    const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : ''
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
    const chunks: Blob[] = []
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data)
    }

    const audioContext = new AudioContext()
    const analyser = audioContext.createAnalyser()
    analyser.fftSize = 256
    audioContext.createMediaStreamSource(stream).connect(analyser)
    const samples = new Uint8Array(analyser.frequencyBinCount)

    session.current = { stream, recorder, chunks, audioContext, frame: 0 }
    const measure = (): void => {
      if (!session.current) return
      analyser.getByteFrequencyData(samples)
      const average = samples.reduce((sum, value) => sum + value, 0) / samples.length
      setLevel(Math.min(1, average / 90))
      session.current.frame = requestAnimationFrame(measure)
    }
    measure()

    recorder.start(250)
    setIsRecording(true)
  }, [])

  const finish = useCallback((): Promise<Blob | null> => {
    const current = session.current
    if (!current || current.recorder.state === 'inactive') {
      release()
      return Promise.resolve(null)
    }
    return new Promise((resolve) => {
      current.recorder.onstop = () => {
        const recording = new Blob(current.chunks, { type: current.recorder.mimeType || 'audio/webm' })
        resolve(recording.size > 0 ? recording : null)
      }
      current.recorder.stop()
      release()
    })
  }, [release])

  const cancel = useCallback((): void => {
    generation.current++
    const current = session.current
    if (current && current.recorder.state !== 'inactive') {
      current.recorder.onstop = null
      current.recorder.stop()
    }
    release()
  }, [release])

  useEffect(() => cancel, [cancel])

  return { isRecording, level, start, finish, cancel }
}
