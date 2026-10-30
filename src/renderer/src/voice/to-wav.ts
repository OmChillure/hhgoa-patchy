const TARGET_SAMPLE_RATE = 16_000 // Wispr requires 16 kHz PCM16 WAV; Groq downsamples to 16 kHz mono anyway

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let index = 0; index < text.length; index++) view.setUint8(offset + index, text.charCodeAt(index))
}

/** Mono 16-bit PCM WAV: 44-byte RIFF header + samples. */
function encodeWav(samples: Float32Array, sampleRate: number): ArrayBuffer {
  const bytesPerSample = 2
  const buffer = new ArrayBuffer(44 + samples.length * bytesPerSample)
  const view = new DataView(buffer)

  writeAscii(view, 0, 'RIFF')
  view.setUint32(4, 36 + samples.length * bytesPerSample, true)
  writeAscii(view, 8, 'WAVE')
  writeAscii(view, 12, 'fmt ')
  view.setUint32(16, 16, true) // fmt chunk size
  view.setUint16(20, 1, true) // PCM
  view.setUint16(22, 1, true) // mono
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * bytesPerSample, true) // byte rate
  view.setUint16(32, bytesPerSample, true) // block align
  view.setUint16(34, 16, true) // bits per sample
  writeAscii(view, 36, 'data')
  view.setUint32(40, samples.length * bytesPerSample, true)

  for (let index = 0; index < samples.length; index++) {
    const sample = Math.max(-1, Math.min(1, samples[index]))
    view.setInt16(44 + index * bytesPerSample, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true)
  }
  return buffer
}

/** Decodes whatever MediaRecorder produced (usually WebM/Opus) and resamples it to 16 kHz mono WAV. */
export async function recordingToWav(recording: Blob): Promise<ArrayBuffer> {
  const decodingContext = new AudioContext()
  try {
    const decoded = await decodingContext.decodeAudioData(await recording.arrayBuffer())
    const frameCount = Math.max(1, Math.floor(decoded.duration * TARGET_SAMPLE_RATE))
    const resampler = new OfflineAudioContext(1, frameCount, TARGET_SAMPLE_RATE)
    const source = resampler.createBufferSource()
    source.buffer = decoded
    source.connect(resampler.destination) // a mono destination mixes stereo input down
    source.start(0)
    const rendered = await resampler.startRendering()
    return encodeWav(rendered.getChannelData(0), TARGET_SAMPLE_RATE)
  } finally {
    void decodingContext.close()
  }
}
