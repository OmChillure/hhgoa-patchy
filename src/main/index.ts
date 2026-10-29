import { app, ipcMain } from 'electron'
import type { PatchyEventLevel } from '../shared/events'
import { IPC_CHANNELS, type AppInfo } from '../shared/patchy-api'
import { initEventLog, listEvents, logInfo, recordEvent } from './events'
import { detectDisplaySessionType } from './platform/session'
import { createTray } from './tray'
import { showDashboard } from './windows'

// A second launch (e.g. from the app menu) just brings the running Patchy's dashboard forward.
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => showDashboard())
  void startPatchy()
}

function registerIpcHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.listEvents, () => listEvents())

  ipcMain.handle(IPC_CHANNELS.getAppInfo, (): AppInfo => ({
    version: app.getVersion(),
    platform: process.platform,
    sessionType: detectDisplaySessionType(),
    electronVersion: process.versions.electron
  }))

  const allowedLevels: PatchyEventLevel[] = ['debug', 'info', 'warn', 'error']
  ipcMain.handle(IPC_CHANNELS.logFromRenderer, (_ipcEvent, level: PatchyEventLevel, title: string, detail?: unknown) => {
    // Renderers may only add plain log lines; turns and actions are recorded by main.
    const safeLevel = allowedLevels.includes(level) ? level : 'info'
    recordEvent({ kind: 'log', level: safeLevel, title: String(title).slice(0, 500), detail })
  })
}

async function startPatchy(): Promise<void> {
  await app.whenReady()
  await initEventLog()

  logInfo('Patchy started', {
    version: app.getVersion(),
    platform: process.platform,
    sessionType: detectDisplaySessionType(),
    electron: process.versions.electron
  })

  registerIpcHandlers()
  createTray()
  showDashboard()
}

// Patchy keeps running in the tray when every window is closed.
app.on('window-all-closed', () => {})
