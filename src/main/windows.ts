import { app, BrowserWindow, shell } from 'electron'
import { join } from 'node:path'
import appIcon from '../../resources/icon.png?asset'
import { IPC_CHANNELS, type DashboardTabId } from '../shared/patchy-api'
import { logInfo, logWarn, recordEvent } from './events'

let dashboardWindow: BrowserWindow | null = null
let isQuitting = false

app.on('before-quit', () => {
  isQuitting = true
})

/** Same locked-down settings for every Patchy window; renderers only talk through the preload API. */
export function secureWebPreferences(): Electron.WebPreferences {
  return {
    preload: join(__dirname, '../preload/index.js'),
    contextIsolation: true,
    nodeIntegration: false,
    sandbox: true
  }
}

/** Renderer warnings and errors go to the Logs tab so problems are visible without DevTools. */
export function forwardConsoleToLog(window: BrowserWindow, windowLabel: string): void {
  window.webContents.on('console-message', (consoleEvent) => {
    const detail = { source: consoleEvent.sourceId, line: consoleEvent.lineNumber }
    if (consoleEvent.level === 'warning') {
      logWarn(`${windowLabel} console: ${consoleEvent.message}`, detail)
    } else if (consoleEvent.level === 'error') {
      recordEvent({ kind: 'log', level: 'error', title: `${windowLabel} console: ${consoleEvent.message}`, detail })
    }
  })
}

export function loadRendererPage(window: BrowserWindow, pageFileName: string): void {
  // In dev, electron-vite serves the renderer with hot reload; in builds it's a file next to main.
  const devServerUrl = process.env.ELECTRON_RENDERER_URL
  if (!app.isPackaged && devServerUrl) {
    void window.loadURL(`${devServerUrl}/${pageFileName}`)
  } else {
    void window.loadFile(join(__dirname, '../renderer', pageFileName))
  }
}

function createDashboardWindow(): BrowserWindow {
  const window = new BrowserWindow({
    title: 'Patchy',
    width: 1120,
    height: 740,
    minWidth: 860,
    minHeight: 560,
    show: false,
    backgroundColor: '#ffffff',
    autoHideMenuBar: true,
    icon: appIcon,
    webPreferences: secureWebPreferences()
  })

  window.once('ready-to-show', () => window.show())

  // Patchy is a tray app: closing the dashboard only hides it. Quit lives in the tray menu.
  window.on('close', (closeEvent) => {
    if (!isQuitting) {
      closeEvent.preventDefault()
      window.hide()
    }
  })
  window.on('closed', () => {
    dashboardWindow = null
  })

  // Links inside the dashboard open in the user's real browser, never inside Patchy.
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) void shell.openExternal(url)
    return { action: 'deny' }
  })

  forwardConsoleToLog(window, 'Dashboard')
  loadRendererPage(window, 'dashboard.html')
  logInfo('Dashboard window created')
  return window
}

export function getDashboardWindow(): BrowserWindow | null {
  return dashboardWindow
}

export function showDashboard(): void {
  if (!dashboardWindow) dashboardWindow = createDashboardWindow()
  if (dashboardWindow.isMinimized()) dashboardWindow.restore()
  dashboardWindow.show()
  dashboardWindow.focus()
}

/** Opens the dashboard on a specific tab (e.g. Conversations, to show a plan). */
export function navigateDashboard(tabId: DashboardTabId): void {
  showDashboard()
  const window = dashboardWindow!
  const sendNavigation = (): void => window.webContents.send(IPC_CHANNELS.navigateDashboard, tabId)
  if (window.webContents.isLoading()) window.webContents.once('did-finish-load', sendNavigation)
  else sendNavigation()
}
