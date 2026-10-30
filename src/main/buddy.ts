import { BrowserWindow, screen, type Rectangle } from 'electron'
import type { BuddyMode, BuddyState, BuddyUpdate, OverlayRect } from '../shared/buddy'
import type { OverlayDrawing, OverlayPoint } from '../shared/drawing'
import { IPC_CHANNELS } from '../shared/patchy-api'
import { logInfo } from './events'
import { detectDisplaySessionType } from './platform/session'
import { forwardConsoleToLog, loadRendererPage, secureWebPreferences } from './windows'

const CURSOR_POLL_INTERVAL_MS = 16 // ~60 fps; the overlay eases between samples

let overlayWindow: BrowserWindow | null = null
let overlayDisplayId: number | null = null
let lastCursorX = Number.NaN
let lastCursorY = Number.NaN
let cursorPollTimer: NodeJS.Timeout | null = null
let backToIdleTimer: NodeJS.Timeout | null = null
/** While a lesson is drawn, the overlay stays on the display the screenshot came from. */
let lessonDisplayBounds: Rectangle | null = null

let currentUpdate: BuddyUpdate = { state: 'idle', mode: 'follow', hidden: false }

/** Guide mode's Done button, in overlay coordinates. The overlay is click-through except right over it. */
let doneButtonRect: OverlayRect | null = null
let overlayAcceptsClicks = false
/** A little slack around the button so a click on its edge isn't lost to the app underneath. */
const DONE_BUTTON_SLACK_PX = 6

/** Wayland doesn't let apps read the global cursor, so the buddy docks in a corner there. */
function detectBuddyMode(): BuddyMode {
  return detectDisplaySessionType() === 'wayland' ? 'docked' : 'follow'
}

function sendToOverlay(channel: string, payload: unknown): void {
  if (overlayWindow && !overlayWindow.isDestroyed()) overlayWindow.webContents.send(channel, payload)
}

function broadcastUpdate(): void {
  sendToOverlay(IPC_CHANNELS.buddyUpdate, currentUpdate)
}

function setOverlayAcceptsClicks(acceptsClicks: boolean): void {
  if (acceptsClicks === overlayAcceptsClicks || !overlayWindow || overlayWindow.isDestroyed()) return
  overlayAcceptsClicks = acceptsClicks
  overlayWindow.setIgnoreMouseEvents(!acceptsClicks)
}

/**
 * Linux can't forward mouse moves to a click-through window, so main (which reads the cursor anyway) switches the
 * overlay to clickable only while the cursor is over the Done button; everywhere else clicks reach the apps below.
 */
function updateClickableArea(cursorInOverlay: { x: number; y: number }): void {
  const rect = doneButtonRect
  if (!rect) return setOverlayAcceptsClicks(false)
  const slack = DONE_BUTTON_SLACK_PX
  setOverlayAcceptsClicks(
    cursorInOverlay.x >= rect.x - slack &&
      cursorInOverlay.x <= rect.x + rect.width + slack &&
      cursorInOverlay.y >= rect.y - slack &&
      cursorInOverlay.y <= rect.y + rect.height + slack
  )
}

/** The overlay reports where the Done button is (null when it's gone). */
export function setDoneButtonRect(rect: OverlayRect | null): void {
  doneButtonRect = rect
  if (!rect) setOverlayAcceptsClicks(false)
}

/** Adds the Done button to the bubble now on screen (guide mode). */
export function showDoneButton(): void {
  currentUpdate = { ...currentUpdate, doneButton: true }
  broadcastUpdate()
}

function pollCursor(): void {
  if (!overlayWindow || overlayWindow.isDestroyed() || currentUpdate.mode !== 'follow') return

  const cursorPoint = screen.getCursorScreenPoint()
  const cursorDisplay = screen.getDisplayNearestPoint(cursorPoint)
  const overlayBounds = lessonDisplayBounds ?? cursorDisplay.bounds
  updateClickableArea({ x: cursorPoint.x - overlayBounds.x, y: cursorPoint.y - overlayBounds.y })

  // The overlay covers one display at a time; it jumps to whichever display the cursor is on,
  // except during a lesson, when the drawings must stay over the screen they describe.
  if (!lessonDisplayBounds && cursorDisplay.id !== overlayDisplayId) {
    overlayWindow.setBounds(cursorDisplay.bounds)
    overlayDisplayId = cursorDisplay.id
  }

  if (cursorPoint.x === lastCursorX && cursorPoint.y === lastCursorY) return
  lastCursorX = cursorPoint.x
  lastCursorY = cursorPoint.y
  sendToOverlay(IPC_CHANNELS.buddyCursor, { x: cursorPoint.x - overlayBounds.x, y: cursorPoint.y - overlayBounds.y })
}

/**
 * Shows the overlay without focusing it and (re)applies the window hints. On X11 the always-on-top
 * hint set before the window manager has taken the window gets dropped, and Electron skips the call
 * when it believes the window is already on top, so it's toggled off and on once the window is up.
 */
function showOverlayOnTop(): void {
  if (!overlayWindow || overlayWindow.isDestroyed()) return
  overlayWindow.showInactive()
  // skipTaskbar comes from the constructor; changing another window state here makes X11 drop this one.
  setTimeout(() => {
    if (!overlayWindow || overlayWindow.isDestroyed()) return
    overlayWindow.setAlwaysOnTop(false)
    overlayWindow.setAlwaysOnTop(true, 'screen-saver')
  }, 400)
}

export function createBuddyOverlay(): void {
  currentUpdate = { ...currentUpdate, mode: detectBuddyMode() }
  const primaryDisplay = screen.getPrimaryDisplay()
  overlayDisplayId = primaryDisplay.id

  overlayWindow = new BrowserWindow({
    ...primaryDisplay.bounds,
    transparent: true,
    backgroundColor: '#00000000',
    frame: false,
    hasShadow: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    focusable: false, // never steals focus from what the user is doing
    skipTaskbar: true,
    alwaysOnTop: true,
    show: false,
    // GNOME (mutter) ignores always-on-top for this unfocusable window, but always stacks dock windows
    // above normal ones, so on Linux the overlay is a dock.
    type: process.platform === 'linux' ? 'dock' : undefined,
    webPreferences: secureWebPreferences()
  })

  // Clicks pass straight through to the apps underneath.
  overlayWindow.setIgnoreMouseEvents(true)
  overlayWindow.setAlwaysOnTop(true, 'screen-saver')
  overlayWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })

  forwardConsoleToLog(overlayWindow, 'Buddy overlay')
  overlayWindow.webContents.once('did-finish-load', () => {
    showOverlayOnTop()
    broadcastUpdate()
  })
  overlayWindow.on('closed', () => {
    overlayWindow = null
  })
  loadRendererPage(overlayWindow, 'overlay.html')

  cursorPollTimer = setInterval(pollCursor, CURSOR_POLL_INTERVAL_MS)
  logInfo(`Buddy overlay created (${currentUpdate.mode} mode)`, { display: primaryDisplay.bounds })
}

export function getBuddyUpdate(): BuddyUpdate {
  return currentUpdate
}

export function speakingDurationMs(text: string): number {
  const wordCount = text.split(/\s+/).filter(Boolean).length
  return Math.min(20_000, Math.max(4_000, 2_500 + wordCount * 380))
}

/** Moves the buddy between idle / listening / thinking / speaking. Speaking falls back to idle on its own. */
export function setBuddyState(state: BuddyState, text?: string): void {
  if (backToIdleTimer) clearTimeout(backToIdleTimer)
  backToIdleTimer = null

  currentUpdate = { ...currentUpdate, state, text: state === 'speaking' ? text : undefined, doneButton: undefined }
  // Back to idle means the answer is over: nothing stays drawn on screen.
  if (state === 'idle') {
    lessonDisplayBounds = null
    currentUpdate = { ...currentUpdate, drawing: undefined }
  }
  broadcastUpdate()

  if (state === 'speaking' && text) {
    backToIdleTimer = setTimeout(() => setBuddyState('idle'), speakingDurationMs(text))
  }
}

/** Keeps the user's selected area highlighted (overlay coordinates on `displayBounds`) while Patchy answers. */
export function showSelectionHighlight(displayBounds: Rectangle, selection: Rectangle): void {
  pinOverlayToDisplay(displayBounds)
  currentUpdate = {
    ...currentUpdate,
    drawing: {
      shapes: [
        {
          id: 'user-selection',
          kind: 'highlight',
          color: 'violet',
          points: [
            { x: selection.x, y: selection.y },
            { x: selection.x + selection.width, y: selection.y + selection.height }
          ]
        }
      ]
    }
  }
  broadcastUpdate()
}

/** Shows one lesson step: the bubble text plus every shape drawn so far. Timing is up to the caller. */
export function showLessonStep(text: string, drawing: OverlayDrawing): void {
  if (backToIdleTimer) clearTimeout(backToIdleTimer)
  backToIdleTimer = null
  currentUpdate = { ...currentUpdate, state: 'speaking', text, drawing, doneButton: undefined }
  broadcastUpdate()
}

/** Pins the overlay to the display a lesson is drawn on until `clearDrawing`. */
export function pinOverlayToDisplay(displayBounds: Rectangle): void {
  lessonDisplayBounds = displayBounds
  if (!overlayWindow || overlayWindow.isDestroyed()) return
  overlayWindow.setBounds(displayBounds)
  overlayDisplayId = screen.getDisplayMatching(displayBounds).id
  // Force a fresh cursor sample relative to the pinned display.
  lastCursorX = Number.NaN
}

export function clearDrawing(): void {
  lessonDisplayBounds = null
  if (!currentUpdate.drawing) return
  currentUpdate = { ...currentUpdate, drawing: undefined }
  broadcastUpdate()
}

/** Moves the current drawing (shapes and pointing spot) to follow scrolled content. */
export function setDrawingOffset(offset: OverlayPoint): void {
  if (!currentUpdate.drawing) return
  currentUpdate = { ...currentUpdate, drawing: { ...currentUpdate.drawing, offset } }
  broadcastUpdate()
}

/** Hides the buddy for a moment (e.g. during a screenshot). Resolves once the overlay has repainted. */
export async function setBuddyHidden(hidden: boolean): Promise<void> {
  currentUpdate = { ...currentUpdate, hidden }
  broadcastUpdate()
  await new Promise((resolve) => setTimeout(resolve, 120))
}

export function isBuddyVisible(): boolean {
  return overlayWindow !== null && !overlayWindow.isDestroyed() && overlayWindow.isVisible()
}

export function setBuddyVisible(visible: boolean): void {
  if (!overlayWindow || overlayWindow.isDestroyed()) return
  if (visible) showOverlayOnTop()
  else overlayWindow.hide()
  logInfo(visible ? 'Buddy shown' : 'Buddy hidden')
}

export function destroyBuddyOverlay(): void {
  if (cursorPollTimer) clearInterval(cursorPollTimer)
  cursorPollTimer = null
  overlayWindow?.destroy()
}
