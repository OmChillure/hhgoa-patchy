import { app, Menu, nativeImage, Tray } from 'electron'
import trayIconPath from '../../resources/tray.png?asset'
import { logInfo } from './events'
import { showDashboard } from './windows'

// Kept at module level so the tray icon isn't garbage collected and disappear.
let tray: Tray | null = null

export function createTray(): void {
  const trayIcon = nativeImage.createFromPath(trayIconPath)
  tray = new Tray(trayIcon)
  tray.setToolTip('Patchy')

  // Linux AppIndicator ignores plain clicks on the icon, so everything is also in the menu.
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Open Patchy', click: () => showDashboard() },
      { type: 'separator' },
      { label: 'Quit Patchy', click: () => app.quit() }
    ])
  )
  tray.on('click', () => showDashboard())

  logInfo('Tray icon ready')
}
