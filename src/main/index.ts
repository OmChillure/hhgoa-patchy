import { app } from 'electron'
import { initAccount } from './account/account'
import { handlePatchyLink } from './account/open-link'
import { startRequestSync } from './account/request-sync'
import { createBuddyOverlay, destroyBuddyOverlay } from './buddy'
import { initEventLog, logInfo, logWarn } from './events'
import { registerHotkeys } from './hotkey'
import { registerIpcHandlers } from './ipc'
import { detectDisplaySessionType } from './platform/session'
import { findSchemeUrl, registerUrlScheme } from './platform/url-scheme'
import { coolDownProviders, detectProviders } from './providers/registry'
import { checkTigerGraph, isTigerGraphConfigured } from './tigergraph/client'
import { createTray } from './tray'
import { showDashboard } from './windows'

// Lets a second dev copy run beside your everyday one with its own events, settings and lock.
if (process.env.PATCHY_USER_DATA_DIR) app.setPath('userData', process.env.PATCHY_USER_DATA_DIR)

// On Wayland, Patchy must run through XWayland: native Wayland ignores always-on-top and window
// positions, so the buddy would hide behind other windows. The platform is chosen before this file
// runs, so it has to come from the command line: `npm run dev` passes --ozone-platform=x11, and a
// packaged build relaunches itself with it.
const isWaylandSession = detectDisplaySessionType() === 'wayland'
if (isWaylandSession && app.isPackaged && !process.argv.includes('--ozone-platform=x11')) {
  app.relaunch({ args: [...process.argv.slice(1), '--ozone-platform=x11'] })
  app.exit(0)
}

// Screenshots must still go through PipeWire (the system screen-share picker): XWayland's own
// X11 capture only sees other XWayland apps and leaves every native Wayland window blank.
if (isWaylandSession) app.commandLine.appendSwitch('enable-features', 'WebRTCPipeWireCapturer')

// A second launch (e.g. from the app menu) just brings the running Patchy's dashboard forward.
if (!app.requestSingleInstanceLock()) {
  app.exit(0)
} else {
  app.on('second-instance', (_event, argv) => {
    const link = findSchemeUrl(argv)
    if (link) handlePatchyLink(link)
    else showDashboard()
  })
  // macOS delivers patchy:// links as an event instead of a command-line argument.
  app.on('open-url', (event, link) => {
    event.preventDefault()
    if (app.isReady()) handlePatchyLink(link)
  })
  void startPatchy()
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
  startRequestSync()
  // Restore the sign-in before the hotkey works, but don't hold up startup on a slow network.
  await Promise.race([initAccount(), new Promise((resolve) => setTimeout(resolve, 3000))])
  void registerUrlScheme()
  createBuddyOverlay()
  createTray()
  registerHotkeys()
  showDashboard()
  const startupLink = findSchemeUrl(process.argv)
  if (startupLink) handlePatchyLink(startupLink)
  void detectProviders() // warm the cache so the first question doesn't wait for detection
  if (isTigerGraphConfigured()) {
    checkTigerGraph()
      .then((where) => logInfo(`TigerGraph Guide Graph connected (${where})`))
      .catch((error: unknown) =>
        logWarn("TigerGraph Guide Graph isn't reachable; guides still work without it", { error: error instanceof Error ? error.message : String(error) })
      )
  }
}

app.on('before-quit', () => {
  destroyBuddyOverlay()
  coolDownProviders()
})

// Patchy keeps running in the tray when every window is closed.
app.on('window-all-closed', () => {})
