import { app, globalShortcut } from 'electron'
import { showAskPopup } from './ask-popup'
import { logInfo, logWarn } from './events'

export const ASK_HOTKEY = 'CommandOrControl+Shift+Space'
export const ASK_HOTKEY_LABEL = process.platform === 'darwin' ? '⌘⇧Space' : 'Ctrl+Shift+Space'

export function registerHotkeys(): void {
  const registered = globalShortcut.register(ASK_HOTKEY, () => showAskPopup())
  if (registered) {
    logInfo(`Hotkey ready: ${ASK_HOTKEY_LABEL} asks about your screen`)
  } else {
    // Another app owns it, or the desktop (e.g. Wayland) blocks global shortcuts.
    logWarn(`Couldn't register ${ASK_HOTKEY_LABEL}. Use "Ask about my screen" in the tray menu instead.`)
  }
}

app.on('will-quit', () => globalShortcut.unregisterAll())
