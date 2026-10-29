import { app } from 'electron'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createBuddyOverlay, destroyBuddyOverlay } from './buddy'
import { initEventLog, logInfo } from './events'
import { registerHotkeys } from './hotkey'
import { registerIpcHandlers } from './ipc'
import { detectDisplaySessionType } from './platform/session'
import { detectProviders } from './providers/registry'
import { createTray } from './tray'
import { showDashboard } from './windows'

// Load .env file explicitly into process.env so it overrides any stale system variables
try {
  const envPath = app.isPackaged ? join(process.resourcesPath, '.env') : join(process.cwd(), '.env')
  if (existsSync(envPath)) {
    const content = readFileSync(envPath, 'utf8')
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      const eqIdx = trimmed.indexOf('=')
      if (eqIdx !== -1) {
        const k = trimmed.slice(0, eqIdx).trim()
        const v = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '')
        process.env[k] = v
      }
    }
  }
} catch {
  // ignore
}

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
  app.quit()
} else {
  app.on('second-instance', () => showDashboard())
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
  createBuddyOverlay()
  createTray()
  registerHotkeys()
  showDashboard()
  void detectProviders() // warm the cache so the first question doesn't wait for detection
}

app.on('before-quit', () => destroyBuddyOverlay())

// Patchy keeps running in the tray when every window is closed.
app.on('window-all-closed', () => {})
