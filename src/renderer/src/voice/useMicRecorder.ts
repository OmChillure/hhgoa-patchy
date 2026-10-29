import { useCallback, useEffect, useRef, useState } from 'react'

export type MicRecorderHook = {
  start: () => Promise<void>
  stop: () => Promise<{ audio: ArrayBuffer; mimeType: string }>
  isRecording: boolean
  level: number // 0..1, for a pulsing waveform
}

export function useMicRecorder(): MicRecorderHook {
  const [isRecording, setIsRecording] = useState(false)
  const [level, setLevel] = useState(0)

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const audioContextRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const animFrameRef = useRef<number | null>(null)
  const stopResolverRef = useRef<((result: { audio: ArrayBuffer; mimeType: string }) => void) | null>(null)

  const stopMonitoring = useCallback((): void => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current)
      animFrameRef.current = null
    }
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close().catch(() => {})
      audioContextRef.current = null
    }
    analyserRef.current = null
    setLevel(0)
  }, [])

  const startMonitoring = useCallback((stream: MediaStream): void => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      const ctx = new AudioCtx()
      audioContextRef.current = ctx

      const source = ctx.createMediaStreamSource(stream)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 256
      source.connect(analyser)
      analyserRef.current = analyser

      const dataArray = new Uint8Array(analyser.frequencyBinCount)

      const updateLevel = (): void => {
        if (!analyserRef.current) return
        analyserRef.current.getByteFrequencyData(dataArray)
        let sum = 0
        for (let i = 0; i < dataArray.length; i++) {
          sum += dataArray[i]
        }
        const avg = sum / dataArray.length
        // Normalize 0..255 to roughly 0..1 with non-linear scaling for nice visual feedback
        const norm = Math.min(1, Math.max(0, avg / 128))
        setLevel(norm)
        animFrameRef.current = requestAnimationFrame(updateLevel)
      }

      updateLevel()
    } catch (e) {
      console.warn('[patchy] Could not start audio level monitoring', e)
    }
  }, [])

  const start = useCallback(async (): Promise<void> => {
    if (isRecording) return

    chunksRef.current = []
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch (err: unknown) {
      const error = err as { name?: string; message?: string }
      if (error?.name === 'NotAllowedError' || error?.name === 'PermissionDeniedError') {
        throw new Error('Microphone permission was denied. Please allow microphone access in system settings.')
      } else if (error?.name === 'NotFoundError' || error?.name === 'DevicesNotFoundError') {
        throw new Error('No microphone was found on this computer.')
      }
      throw new Error(`Could not access microphone: ${error?.message || String(err)}`)
    }

    streamRef.current = stream
    startMonitoring(stream)

    const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? 'audio/webm;codecs=opus'
      : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : 'audio/mp4'

    const recorder = new MediaRecorder(stream, { mimeType })
    mediaRecorderRef.current = recorder

    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        chunksRef.current.push(event.data)
      }
    }

    recorder.onstop = async () => {
      const recordedBlob = new Blob(chunksRef.current, { type: mimeType })
      const buffer = await recordedBlob.arrayBuffer()
      if (stopResolverRef.current) {
        stopResolverRef.current({ audio: buffer, mimeType })
        stopResolverRef.current = null
      }
    }

    recorder.start(100) // collect chunks every 100ms
    setIsRecording(true)
  }, [isRecording, startMonitoring])

  const stop = useCallback((): Promise<{ audio: ArrayBuffer; mimeType: string }> => {
    return new Promise((resolve, reject) => {
      const recorder = mediaRecorderRef.current
      if (!recorder || recorder.state === 'inactive') {
        stopMonitoring()
        setIsRecording(false)
        reject(new Error('Recorder is not active'))
        return
      }

      stopResolverRef.current = resolve

      recorder.stop()
      stopMonitoring()
      setIsRecording(false)

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop())
        streamRef.current = null
      }
    })
  }, [stopMonitoring])

  useEffect(() => {
    return () => {
      stopMonitoring()
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop())
      }
    }
  }, [stopMonitoring])

  return {
    start,
    stop,
    isRecording,
    level
  }
}
