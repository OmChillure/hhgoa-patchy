import { app, Menu, nativeImage, Tray } from 'electron'
import trayIconPath from '../../resources/tray.png?asset'
import { showAskPopup } from './ask-popup'
import { isBuddyVisible, setBuddyVisible } from './buddy'
import { logInfo } from './events'
import { TALK_HOTKEY_LABEL } from './hotkey'
import { showDashboard } from './windows'

// Kept at module level so the tray icon isn't garbage collected and disappear.
let tray: Tray | null = null

function buildTrayMenu(): Menu {
  return Menu.buildFromTemplate([
    { label: `Ask about my screen…  (${TALK_HOTKEY_LABEL})`, click: () => showAskPopup() },
    { label: 'Open Patchy', click: () => showDashboard() },
    {
      label: 'Show buddy',
      type: 'checkbox',
      checked: isBuddyVisible(),
      click: (menuItem) => {
        setBuddyVisible(menuItem.checked)
        tray?.setContextMenu(buildTrayMenu())
      }
    },
    { type: 'separator' },
    { label: 'Quit Patchy', click: () => app.quit() }
  ])
}

export function createTray(): void {
  const trayIcon = nativeImage.createFromPath(trayIconPath)
  tray = new Tray(trayIcon)
  tray.setToolTip('Patchy')

  // Linux AppIndicator ignores plain clicks on the icon, so everything is also in the menu.
  tray.setContextMenu(buildTrayMenu())
  tray.on('click', () => showDashboard())

  logInfo('Tray icon ready')
}
