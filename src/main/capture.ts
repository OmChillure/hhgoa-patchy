import { desktopCapturer, screen } from 'electron'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { getBuddyUpdate, setBuddyHidden } from './buddy'
import { cliWorkFolder } from './providers/run-cli'

/** Longest side sent to the model. Big enough to read UI text, small enough to stay fast. */
const MAX_SCREENSHOT_LONG_EDGE = 1600
const THUMBNAIL_WIDTH = 240

export type ScreenCapture = {
  path: string
  /** Pixel size of the saved screenshot, which the model's coordinates refer to. */
  width: number
  height: number
  /** Where that screenshot sits on the desktop, for mapping coordinates back later. */
  displayBounds: { x: number; y: number; width: number; height: number }
  /** Small JPEG data URL for the Conversations tab. */
  thumbnailDataUrl: string
}

/** Captures the display the user is working on (the cursor's display, or the primary one when docked). */
export async function captureScreen(captureId: string): Promise<ScreenCapture> {
  const display =
    getBuddyUpdate().mode === 'follow'
      ? screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
      : screen.getPrimaryDisplay()

  const nativeWidth = display.size.width * display.scaleFactor
  const nativeHeight = display.size.height * display.scaleFactor
  const downscale = Math.min(1, MAX_SCREENSHOT_LONG_EDGE / Math.max(nativeWidth, nativeHeight))
  const thumbnailSize = { width: Math.round(nativeWidth * downscale), height: Math.round(nativeHeight * downscale) }

  // Hide the buddy so it isn't in the picture.
  await setBuddyHidden(true)
  let sources: Electron.DesktopCapturerSource[]
  try {
    sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize })
  } finally {
    await setBuddyHidden(false)
  }

  const source = sources.find((candidate) => candidate.display_id === String(display.id)) ?? sources[0]
  if (!source || source.thumbnail.isEmpty()) {
    throw new Error("Couldn't capture the screen. On Linux, allow screen sharing when asked; on macOS, grant Screen Recording.")
  }

  const image = source.thumbnail
  const size = image.getSize()
  const screenshotsFolder = join(cliWorkFolder(), 'screenshots')
  await mkdir(screenshotsFolder, { recursive: true })
  const path = join(screenshotsFolder, `${captureId}.jpg`)
  await writeFile(path, image.toJPEG(85))

  const thumbnail = image.resize({ width: THUMBNAIL_WIDTH, quality: 'good' })
  return {
    path,
    width: size.width,
    height: size.height,
    displayBounds: display.bounds,
    thumbnailDataUrl: `data:image/jpeg;base64,${thumbnail.toJPEG(60).toString('base64')}`
  }
}

export async function deleteCapture(capture: ScreenCapture): Promise<void> {
  await rm(capture.path, { force: true })
}
