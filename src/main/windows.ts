import { app, BrowserWindow, shell } from 'electron'
import { join } from 'node:path'
import appIcon from '../../resources/icon.png?asset'
import { logInfo, logWarn, recordEvent } from './events'

let dashboardWindow: BrowserWindow | null = null
let isQuitting = false

app.on('before-quit', () => {
  isQuitting = true
})

function loadRendererPage(window: BrowserWindow, pageFileName: string): void {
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
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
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

  // Renderer warnings and errors go to the Logs tab so problems are visible without DevTools.
  window.webContents.on('console-message', (consoleEvent) => {
    if (consoleEvent.level === 'warning') {
      logWarn(`Dashboard console: ${consoleEvent.message}`, { source: consoleEvent.sourceId, line: consoleEvent.lineNumber })
    } else if (consoleEvent.level === 'error') {
      recordEvent({
        kind: 'log',
        level: 'error',
        title: `Dashboard console: ${consoleEvent.message}`,
        detail: { source: consoleEvent.sourceId, line: consoleEvent.lineNumber }
      })
    }
  })

  loadRendererPage(window, 'dashboard.html')
  logInfo('Dashboard window created')
  return window
}

export function showDashboard(): void {
  if (!dashboardWindow) dashboardWindow = createDashboardWindow()
  if (dashboardWindow.isMinimized()) dashboardWindow.restore()
  dashboardWindow.show()
  dashboardWindow.focus()
}
