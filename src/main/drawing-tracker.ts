import { desktopCapturer, screen, type Rectangle } from 'electron'
import { buildMask, changedFraction, estimateShift, type Frame } from './frame-shift'

/**
 * Keeps drawings attached to the content under them. While a lesson is on screen it grabs a tiny grayscale
 * frame a few times a second and compares it with the previous one: if the picture moved (the user scrolled),
 * it reports the shift so the drawings can move the same way; if the picture changed completely (another tab or
 * app), it reports that so the drawings can be cleared.
 */

const FRAME_WIDTH = 320
const TICK_INTERVAL_MS = 200
/** A shift is accepted when it explains the new frame this well... */
const SHIFT_MATCH_THRESHOLD = 10
/** ...and clearly better than "nothing moved". */
const SHIFT_IMPROVEMENT_RATIO = 0.5
/** Above this even the best shift doesn't explain the new frame: the content was replaced. */
const CONTENT_CHANGED_THRESHOLD = 28

export type DrawingTrackerOptions = {
  displayBounds: Rectangle
  /** Areas Patchy itself painted (shapes, buddy, bubble), in overlay coordinates. They don't scroll, so they're ignored. */
  getPaintedAreas: () => Rectangle[]
  /** The content moved by this much, in overlay px. */
  onShift: (dx: number, dy: number) => void
  onContentChanged: () => void
  /** Average difference that counts as "changed". Defaults to the content being replaced (another tab or app). */
  contentChangedThreshold?: number
  /** Also report a change when this share of pixels clearly changed (e.g. 0.004 catches a menu opening). Off by default. */
  changedPixelShare?: number
}

/** A small grayscale frame of the display (about 320 px wide): cheap enough to take several times a second. */
export async function captureFrame(displayBounds: Rectangle): Promise<Frame | null> {
  const frameHeight = Math.round((FRAME_WIDTH * displayBounds.height) / displayBounds.width)
  const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: FRAME_WIDTH, height: frameHeight } })
  const display = screen.getDisplayMatching(displayBounds)
  const source = sources.find((candidate) => candidate.display_id === String(display.id)) ?? sources[0]
  if (!source || source.thumbnail.isEmpty()) return null

  const { width, height } = source.thumbnail.getSize()
  const bgra = source.thumbnail.toBitmap()
  const gray = new Uint8Array(width * height)
  for (let pixel = 0; pixel < gray.length; pixel++) {
    const offset = pixel * 4
    // Rec. 601 luma from BGRA
    gray[pixel] = (bgra[offset + 2] * 77 + bgra[offset + 1] * 150 + bgra[offset] * 29) >> 8
  }
  return { width, height, gray }
}

/** Starts tracking; returns a function that stops it. */
export function startDrawingTracker(options: DrawingTrackerOptions): () => void {
  let isRunning = true
  let previousFrame: Frame | null = null
  let timer: NodeJS.Timeout | null = null

  const tick = async (): Promise<void> => {
    if (!isRunning) return
    try {
      const frame = await captureFrame(options.displayBounds)
      if (frame && previousFrame && frame.width === previousFrame.width && frame.height === previousFrame.height) {
        const mask = buildMask(frame, options.getPaintedAreas(), options.displayBounds)
        const estimate = estimateShift(previousFrame, frame, mask)
        const scale = options.displayBounds.width / frame.width
        const isClearShift =
          (estimate.dx !== 0 || estimate.dy !== 0) &&
          estimate.difference < SHIFT_MATCH_THRESHOLD &&
          estimate.difference < estimate.differenceIfStill * SHIFT_IMPROVEMENT_RATIO

        if (isClearShift) {
          options.onShift(estimate.dx * scale, estimate.dy * scale)
        } else if (
          estimate.difference > (options.contentChangedThreshold ?? CONTENT_CHANGED_THRESHOLD) ||
          (options.changedPixelShare !== undefined && changedFraction(previousFrame, frame, mask) > options.changedPixelShare)
        ) {
          options.onContentChanged()
          return // the caller stops the tracker
        }
      }
      if (frame) previousFrame = frame
    } catch {
      // A failed capture just skips this tick.
    }
    if (isRunning) timer = setTimeout(() => void tick(), TICK_INTERVAL_MS)
  }

  timer = setTimeout(() => void tick(), TICK_INTERVAL_MS)
  return () => {
    isRunning = false
    if (timer) clearTimeout(timer)
  }
}
