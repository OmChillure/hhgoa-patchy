import { BrowserWindow, screen, type Rectangle } from 'electron'
import { IPC_CHANNELS } from '../shared/patchy-api'
import { isAllowedToAsk } from './account/account'
import { logInfo } from './events'
import { GUIDE_SYSTEM_PROMPT } from './guide'
import { warmUpForQuestion } from './turn'
import { forwardConsoleToLog, loadRendererPage, secureWebPreferences, showDashboard } from './windows'

/**
 * The "ask" layer: a transparent window over the whole display with the question box at the top.
 * Covering the screen lets the user drag (or double-click) a box around what they want explained.
 */
let popupWindow: BrowserWindow | null = null

function createPopupWindow(): BrowserWindow {
  const window = new BrowserWindow({
    transparent: true,
    backgroundColor: '#00000000',
    frame: false,
    hasShadow: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    show: false,
    webPreferences: secureWebPreferences()
  })
  window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })

  // Switching to another app (e.g. Alt+Tab) dismisses it.
  window.on('blur', () => window.hide())
  window.on('closed', () => {
    popupWindow = null
  })

  forwardConsoleToLog(window, 'Ask layer')
  loadRendererPage(window, 'popup.html')
  return window
}

/** Shows the ask layer over the display the cursor is on. */
export function showAskPopup(): void {
  // Questions belong to an account: signed out, the hotkey and tray open the sign-in screen instead.
  if (!isAllowedToAsk()) {
    logInfo('Sign in to Patchy to ask questions')
    showDashboard()
    return
  }

  // The user is about to ask: start the AI now, while they type or speak.
  void warmUpForQuestion([GUIDE_SYSTEM_PROMPT])

  if (!popupWindow) popupWindow = createPopupWindow()

  const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
  popupWindow.setBounds(display.bounds)

  const windowToShow = popupWindow
  const reveal = (): void => {
    windowToShow.show()
    // Re-applied after showing: X11 drops these hints when they're set on a hidden window.
    windowToShow.setAlwaysOnTop(true, 'screen-saver')
    windowToShow.setSkipTaskbar(true)
    windowToShow.focus()
  }
  if (windowToShow.webContents.isLoading()) windowToShow.webContents.once('did-finish-load', reveal)
  else reveal()
}

export function isAskPopupVisible(): boolean {
  return popupWindow !== null && !popupWindow.isDestroyed() && popupWindow.isVisible()
}

/** Where the ask layer actually sits (the window manager may keep it below the top bar). */
export function getAskPopupBounds(): Rectangle | null {
  return popupWindow && !popupWindow.isDestroyed() ? popupWindow.getBounds() : null
}

/** Ctrl+Space while the ask box is open: the box decides (send what was said, or close). */
export function sendHotkeyToAskPopup(): void {
  if (popupWindow && !popupWindow.isDestroyed()) popupWindow.webContents.send(IPC_CHANNELS.askPopupHotkey)
}

export function hideAskPopup(): void {
  popupWindow?.hide()
}
