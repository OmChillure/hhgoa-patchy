import { app, globalShortcut } from 'electron'
import { isAskPopupVisible, sendHotkeyToAskPopup, showAskPopup } from './ask-popup'
import { getBuddyUpdate, setBuddyState } from './buddy'
import { logInfo, logWarn } from './events'
import { advanceGuide, isGuideWaitingForUser, stopGuide } from './guide'
import { stopLesson } from './lesson'
import { cancelCurrentTurn, isTurnInProgress } from './turn'
import { cancelPendingWorkflow, getPendingWorkflow } from './workflow'

/**
 * One key to start and stop Patchy, chosen by the user. While Patchy runs it replaces Ctrl+Space
 * (autocomplete in VS Code and other editors) in every app. Avoid Ctrl+C (copy), Alt+Space (GNOME
 * window menu) and Super+Space (keyboard layout) if this is ever changed.
 */
export const TALK_HOTKEY = 'Control+Space'
export const TALK_HOTKEY_LABEL = process.platform === 'darwin' ? '⌃Space' : 'Ctrl+Space'

/**
 * Start when idle; otherwise stop whatever is happening (ask box, thinking, speaking, drawing, approval card).
 * During a guide, while a step waits for the user, it means "next step" instead.
 */
function startOrStop(): void {
  if (isAskPopupVisible()) {
    sendHotkeyToAskPopup() // listening: write down what was said; otherwise the box closes itself
    return
  }

  // Guide mode: a step is on screen and Patchy is waiting, so the key means "next step".
  if (isGuideWaitingForUser()) {
    advanceGuide()
    return
  }

  if (isTurnInProgress() || getBuddyUpdate().state !== 'idle' || getPendingWorkflow()) {
    stopGuide()
    cancelCurrentTurn()
    cancelPendingWorkflow()
    stopLesson()
    setBuddyState('idle')
    logInfo(`Stopped with ${TALK_HOTKEY_LABEL}`)
    return
  }

  // Opens the ask box: type, or use its mic button.
  showAskPopup()
}

export function registerHotkeys(): void {
  const registered = globalShortcut.register(TALK_HOTKEY, startOrStop)
  if (registered) {
    logInfo(`Hotkey ready: ${TALK_HOTKEY_LABEL} starts and stops Patchy`)
  } else {
    // Another app owns it, or the desktop (e.g. Wayland) blocks global shortcuts.
    logWarn(`Couldn't register ${TALK_HOTKEY_LABEL}. Use "Ask about my screen" in the tray menu instead.`)
  }
}

app.on('will-quit', () => {
  if (app.isReady()) {
    try {
      globalShortcut.unregisterAll()
    } catch {
      // Ignore if shortcuts were not registered or already cleaned up
    }
  }
})
