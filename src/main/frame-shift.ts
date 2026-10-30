import type { Rectangle } from 'electron'

/**
 * Pure frame comparison for scroll tracking (no Electron APIs, so it can be unit tested).
 * Frames are small grayscale screenshots; masks mark pixels Patchy painted itself.
 */

/** Largest shift looked for between two frames, in frame pixels (~300 screen px on a 1920px display). */
const MAX_SHIFT = 50
/** Only every Nth pixel is compared; plenty for a 320px frame and keeps each comparison a few milliseconds. */
const SAMPLE_STEP = 2
/** Mean gray-level difference (0-255) below which two frames count as the same. */
const UNCHANGED_THRESHOLD = 2.5
/** Space kept around painted areas when masking them out, in overlay px (strokes, halos, labels). */
const MASK_MARGIN = 24

export type Frame = { width: number; height: number; gray: Uint8Array }

export function buildMask(frame: Frame, areas: Rectangle[], displayBounds: Rectangle): Uint8Array {
  const mask = new Uint8Array(frame.width * frame.height)
  const scale = frame.width / displayBounds.width
  for (const area of areas) {
    const left = Math.max(0, Math.floor((area.x - MASK_MARGIN) * scale))
    const top = Math.max(0, Math.floor((area.y - MASK_MARGIN) * scale))
    const right = Math.min(frame.width, Math.ceil((area.x + area.width + MASK_MARGIN) * scale))
    const bottom = Math.min(frame.height, Math.ceil((area.y + area.height + MASK_MARGIN) * scale))
    for (let y = top; y < bottom; y++) mask.fill(1, y * frame.width + left, y * frame.width + right)
  }
  return mask
}

/** Mean difference between `next` and `previous` moved by (dx, dy), skipping masked pixels in either frame. */
function shiftedDifference(previous: Frame, next: Frame, mask: Uint8Array, dx: number, dy: number): number {
  let total = 0
  let count = 0
  const { width, height } = next
  for (let y = Math.max(0, dy); y < Math.min(height, height + dy); y += SAMPLE_STEP) {
    const previousRow = (y - dy) * width
    const nextRow = y * width
    for (let x = Math.max(0, dx); x < Math.min(width, width + dx); x += SAMPLE_STEP) {
      if (mask[nextRow + x] || mask[previousRow + x - dx]) continue
      total += Math.abs(next.gray[nextRow + x] - previous.gray[previousRow + x - dx])
      count++
    }
  }
  // Too little to compare (e.g. a huge shift with everything masked) counts as a bad match.
  return count > 200 ? total / count : Number.POSITIVE_INFINITY
}

export type ShiftEstimate = { dx: number; dy: number; difference: number; differenceIfStill: number }

/** Scrolling is almost always along one axis, so each axis is searched on its own. */
export function estimateShift(previous: Frame, next: Frame, mask: Uint8Array): ShiftEstimate {
  const differenceIfStill = shiftedDifference(previous, next, mask, 0, 0)
  let best: ShiftEstimate = { dx: 0, dy: 0, difference: differenceIfStill, differenceIfStill }
  if (differenceIfStill < UNCHANGED_THRESHOLD) return best

  for (let shift = -MAX_SHIFT; shift <= MAX_SHIFT; shift++) {
    if (shift === 0) continue
    const vertical = shiftedDifference(previous, next, mask, 0, shift)
    if (vertical < best.difference) best = { dx: 0, dy: shift, difference: vertical, differenceIfStill }
    const horizontal = shiftedDifference(previous, next, mask, shift, 0)
    if (horizontal < best.difference) best = { dx: shift, dy: 0, difference: horizontal, differenceIfStill }
  }
  return best
}

/** A pixel counts as changed when its gray level moved this much (ignores compression noise and caret blinks). */
const CHANGED_PIXEL_DELTA = 40

/**
 * Share of unmasked pixels that clearly changed, without looking for a shift. Catches small but real changes the
 * mean misses, like a menu or dropdown opening in one corner of an otherwise unchanged screen.
 */
export function changedFraction(previous: Frame, next: Frame, mask: Uint8Array): number {
  let changed = 0
  let count = 0
  for (let pixel = 0; pixel < next.gray.length; pixel++) {
    if (mask[pixel]) continue
    count++
    if (Math.abs(next.gray[pixel] - previous.gray[pixel]) > CHANGED_PIXEL_DELTA) changed++
  }
  return count > 0 ? changed / count : 0
}
