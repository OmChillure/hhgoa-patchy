import { BrowserWindow, screen } from 'electron'
import { forwardConsoleToLog, loadRendererPage, secureWebPreferences } from './windows'

const POPUP_WIDTH = 640
const POPUP_HEIGHT = 96

let popupWindow: BrowserWindow | null = null

function createPopupWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: POPUP_WIDTH,
    height: POPUP_HEIGHT,
    transparent: true,
    backgroundColor: '#00000000',
    frame: false,
    hasShadow: false,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    show: false,
    webPreferences: secureWebPreferences()
  })
  window.setAlwaysOnTop(true, 'screen-saver')
  window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })

  // Clicking anywhere else dismisses it, like a launcher.
  window.on('blur', () => window.hide())
  window.on('closed', () => {
    popupWindow = null
  })

  forwardConsoleToLog(window, 'Ask popup')
  loadRendererPage(window, 'popup.html')
  return window
}

/** Shows the "Ask about my screen" box near the top of the display the cursor is on. */
export function showAskPopup(): void {
  if (!popupWindow) popupWindow = createPopupWindow()

  const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
  const { x, y, width, height } = display.workArea
  popupWindow.setBounds({
    x: Math.round(x + (width - POPUP_WIDTH) / 2),
    y: Math.round(y + height * 0.22),
    width: POPUP_WIDTH,
    height: POPUP_HEIGHT
  })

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

export function hideAskPopup(): void {
  popupWindow?.hide()
}
