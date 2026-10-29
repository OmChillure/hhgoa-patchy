import { app, ipcMain, shell } from 'electron'
import type { SiteSearch } from '../shared/actions'
import type { PatchyEventLevel } from '../shared/events'
import { IPC_CHANNELS, type AppInfo } from '../shared/patchy-api'
import type { PatchySettings, ProviderId, TerminalPurpose } from '../shared/providers'
import { buildSearchUrl } from './actions/site-urls'
import { hideAskPopup, showAskPopup } from './ask-popup'
import { getBuddyUpdate } from './buddy'
import { listEvents, logError, logInfo, recordEvent } from './events'
import { activateLicense, DODO_CHECKOUT_URL, getPlanStatus } from './payments/license'
import { detectDisplaySessionType } from './platform/session'
import { openInTerminal } from './platform/terminal'
import { detectProviders, getProvider } from './providers/registry'
import { getSettings, setSecret, updateSettings } from './settings'
import { runTurn } from './turn'

const allowedLevels: PatchyEventLevel[] = ['debug', 'info', 'warn', 'error']

function requireProvider(providerId: ProviderId): NonNullable<ReturnType<typeof getProvider>> {
  const provider = getProvider(providerId)
  if (!provider) throw new Error(`Unknown provider: ${providerId}`)
  return provider
}

export function registerIpcHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.listEvents, () => listEvents())

  ipcMain.handle(IPC_CHANNELS.getAppInfo, (): AppInfo => ({
    version: app.getVersion(),
    platform: process.platform,
    sessionType: detectDisplaySessionType(),
    electronVersion: process.versions.electron
  }))

  ipcMain.handle(IPC_CHANNELS.logFromRenderer, (_ipcEvent, level: PatchyEventLevel, title: string, detail?: unknown) => {
    // Renderers may only add plain log lines; turns and actions are recorded by main.
    const safeLevel = allowedLevels.includes(level) ? level : 'info'
    recordEvent({ kind: 'log', level: safeLevel, title: String(title).slice(0, 500), detail })
  })

  ipcMain.handle(IPC_CHANNELS.listProviders, (_ipcEvent, refresh?: boolean) => detectProviders(refresh === true))

  ipcMain.handle(IPC_CHANNELS.getSettings, () => getSettings())

  ipcMain.handle(IPC_CHANNELS.setActiveProvider, (_ipcEvent, providerId: ProviderId) => {
    const provider = requireProvider(providerId)
    logInfo(`Switched AI provider to ${provider.name}`)
    return updateSettings({ activeProviderId: provider.id })
  })

  ipcMain.handle(IPC_CHANNELS.openProviderTerminal, (_ipcEvent, providerId: ProviderId, purpose: TerminalPurpose) => {
    const provider = requireProvider(providerId)
    const commandLine =
      purpose === 'install'
        ? process.platform === 'win32'
          ? provider.installCommand.windows
          : provider.installCommand.posix
        : provider.loginCommand
    try {
      openInTerminal(commandLine)
      logInfo(`Opened a terminal to ${purpose} ${provider.name}`, { command: commandLine })
    } catch (error) {
      logError(`Couldn't open a terminal for ${provider.name}`, { command: commandLine, error: String(error) })
      throw error
    }
  })

  ipcMain.handle(IPC_CHANNELS.testProvider, (_ipcEvent, providerId: ProviderId) =>
    runTurn({ question: 'Say hi and tell me you are ready, in under ten words.', providerId, recordAsTurn: false })
  )

  ipcMain.handle(IPC_CHANNELS.ask, (_ipcEvent, question: string) => runTurn({ question: String(question), recordAsTurn: true }))

  ipcMain.handle(IPC_CHANNELS.getBuddyUpdate, () => getBuddyUpdate())

  ipcMain.handle(IPC_CHANNELS.openAskPopup, () => showAskPopup())
  ipcMain.handle(IPC_CHANNELS.closeAskPopup, () => hideAskPopup())

  ipcMain.handle(IPC_CHANNELS.submitAskPopup, async (_ipcEvent, question: string) => {
    hideAskPopup()
    // Give the window manager a moment to remove the popup so it isn't in the screenshot.
    await new Promise((resolve) => setTimeout(resolve, 150))
    // Not awaited: the buddy shows the answer, the popup doesn't wait for it.
    void runTurn({ question: String(question), recordAsTurn: true, includeScreenshot: true })
  })

  // Feature extensions (added at the end)
  ipcMain.handle(IPC_CHANNELS.respondAction, async (_ipcEvent, actionId: string, approve: boolean) => {
    const events = listEvents()
    const target = events.find((e) => e.kind === 'action' && (e.detail as { actionId?: string })?.actionId === actionId)
    const actionTitle = target ? target.title : 'Action'

    if (!approve) {
      recordEvent({
        kind: 'action',
        level: 'info',
        status: 'rejected',
        title: `Rejected: ${actionTitle}`,
        detail: { actionId }
      })
      return
    }

    recordEvent({
      kind: 'action',
      level: 'info',
      status: 'approved',
      title: `Approved: ${actionTitle}`,
      detail: { actionId }
    })

    const searches = (target?.detail as { searches?: SiteSearch[] })?.searches
    if (Array.isArray(searches) && searches.length > 0) {
      for (const search of searches) {
        try {
          const { url } = buildSearchUrl(search)
          await shell.openExternal(url)
        } catch (err) {
          logError(`Could not open tab for ${search.site}`, { error: String(err) })
        }
      }
    }

    recordEvent({
      kind: 'action',
      level: 'info',
      status: 'done',
      title: `Completed: ${actionTitle}`,
      detail: { actionId }
    })
  })

  ipcMain.handle(IPC_CHANNELS.updateSettings, (_ipcEvent, partial: Partial<PatchySettings>) => {
    return updateSettings(partial)
  })

  ipcMain.handle(IPC_CHANNELS.setSecret, (_ipcEvent, name: 'wispr' | 'elevenlabs', value: string) => {
    return setSecret(name, value)
  })

  ipcMain.handle(IPC_CHANNELS.getPlanStatus, () => {
    return getPlanStatus()
  })

  ipcMain.handle(IPC_CHANNELS.activateLicense, (_ipcEvent, key: string) => {
    return activateLicense(key)
  })

  ipcMain.handle(IPC_CHANNELS.openCheckout, async () => {
    await shell.openExternal(DODO_CHECKOUT_URL)
  })
}
