import { app, ipcMain, shell } from 'electron'
import type { PatchyEventLevel } from '../shared/events'
import { IPC_CHANNELS, type AppInfo, type SelectionRect } from '../shared/patchy-api'
import type { ProviderId, TerminalPurpose } from '../shared/providers'
import { getAccountState, isAllowedToAsk, signIn, signOut, signUp } from './account/account'
import { cancelBrowserSignIn, startBrowserSignIn } from './account/browser-sign-in'
import { patchySiteUrl } from './account/supabase-client'
import { getAskPopupBounds, hideAskPopup, showAskPopup } from './ask-popup'
import { getBuddyUpdate, setDoneButtonRect } from './buddy'
import { listEvents, logError, logInfo, recordEvent } from './events'
import { advanceGuide, isGuideRequest, startGuide } from './guide'
import { detectDisplaySessionType } from './platform/session'
import { openInTerminal } from './platform/terminal'
import { detectProviders, getProvider } from './providers/registry'
import { getSettings, updateSettings } from './settings'
import { resetConversation, runTurn } from './turn'
import { getGuideGraphStats } from './tigergraph/guide-graph'
import { getVoiceStatus, transcribe } from './voice/speech-to-text'
import { getDashboardWindow } from './windows'
import { getPendingWorkflow, respondToWorkflow } from './workflow'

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

  ipcMain.handle(IPC_CHANNELS.ask, async (_ipcEvent, question: string) => {
    if (!isAllowedToAsk()) return { ok: false, turnId: '', error: 'Sign in to Patchy first.' }
    if (isGuideRequest(String(question))) {
      // Guides point at the app being used, so get the dashboard out of the way first.
      getDashboardWindow()?.minimize()
      await new Promise((resolve) => setTimeout(resolve, 400))
      return startGuide(String(question))
    }
    return runTurn({ question: String(question), recordAsTurn: true })
  })

  ipcMain.handle(IPC_CHANNELS.getBuddyUpdate, () => getBuddyUpdate())

  ipcMain.handle(IPC_CHANNELS.openAskPopup, () => showAskPopup())
  ipcMain.handle(IPC_CHANNELS.closeAskPopup, () => hideAskPopup())

  ipcMain.handle(IPC_CHANNELS.submitAskPopup, async (_ipcEvent, question: string, selection: SelectionRect | null) => {
    // The renderer sends the box relative to the ask layer; turn it into desktop coordinates.
    const layerBounds = getAskPopupBounds()
    const selectionOnScreen =
      selection && layerBounds && selection.width > 0 && selection.height > 0
        ? { x: layerBounds.x + selection.x, y: layerBounds.y + selection.y, width: selection.width, height: selection.height }
        : undefined

    hideAskPopup()
    // Give the window manager a moment to remove the layer so it isn't in the screenshot.
    await new Promise((resolve) => setTimeout(resolve, 150))

    if (!isAllowedToAsk()) return
    const typedQuestion = String(question).trim()
    const finalQuestion = typedQuestion || (selectionOnScreen ? 'Explain what is in the area I selected.' : '')
    // Not awaited: the buddy shows the answer, the layer doesn't wait for it.
    if (isGuideRequest(finalQuestion)) void startGuide(finalQuestion, selectionOnScreen)
    else void runTurn({ question: finalQuestion, recordAsTurn: true, includeScreenshot: true, selection: selectionOnScreen })
  })

  ipcMain.handle(IPC_CHANNELS.getPendingWorkflow, () => getPendingWorkflow())
  ipcMain.handle(IPC_CHANNELS.respondToWorkflow, (_ipcEvent, workflowId: string, approve: boolean) =>
    respondToWorkflow(String(workflowId), approve === true)
  )

  ipcMain.handle(IPC_CHANNELS.resetConversation, () => resetConversation())

  ipcMain.handle(IPC_CHANNELS.getAccount, () => getAccountState())
  ipcMain.handle(IPC_CHANNELS.signIn, (_ipcEvent, email: string, password: string) => signIn(email, password))
  ipcMain.handle(IPC_CHANNELS.signUp, (_ipcEvent, email: string, password: string) => signUp(email, password))
  ipcMain.handle(IPC_CHANNELS.signOut, () => signOut())
  ipcMain.handle(IPC_CHANNELS.openWebsite, (_ipcEvent, path: string) => {
    // Only pages of the Patchy website: the renderer can't make main open arbitrary URLs.
    const page = new URL(String(path), `${patchySiteUrl}/`)
    if (page.origin === new URL(patchySiteUrl).origin) void shell.openExternal(page.toString())
  })
  ipcMain.handle(IPC_CHANNELS.startBrowserSignIn, (_ipcEvent, mode: string) =>
    startBrowserSignIn(mode === 'sign-up' ? 'sign-up' : 'sign-in')
  )
  ipcMain.handle(IPC_CHANNELS.cancelBrowserSignIn, () => cancelBrowserSignIn())

  ipcMain.handle(IPC_CHANNELS.reportDoneButton, (_ipcEvent, rect: unknown) => {
    const candidate = rect as { x?: unknown; y?: unknown; width?: unknown; height?: unknown } | null
    const isSaneRect =
      candidate !== null &&
      [candidate.x, candidate.y, candidate.width, candidate.height].every((value) => typeof value === 'number' && Number.isFinite(value)) &&
      (candidate.width as number) > 0 && (candidate.width as number) < 600 &&
      (candidate.height as number) > 0 && (candidate.height as number) < 200
    setDoneButtonRect(isSaneRect ? (candidate as { x: number; y: number; width: number; height: number }) : null)
  })
  ipcMain.handle(IPC_CHANNELS.guideNext, () => advanceGuide())
  ipcMain.handle(IPC_CHANNELS.getGuideGraphStats, () => getGuideGraphStats())

  ipcMain.handle(IPC_CHANNELS.getVoiceStatus, () => getVoiceStatus())
  ipcMain.handle(IPC_CHANNELS.transcribe, (_ipcEvent, wavAudio: unknown) => {
    if (!(wavAudio instanceof ArrayBuffer) && !ArrayBuffer.isView(wavAudio)) {
      return { ok: false, error: 'No audio was recorded.' }
    }
    const bytes = wavAudio instanceof ArrayBuffer ? wavAudio : wavAudio.buffer.slice(wavAudio.byteOffset, wavAudio.byteOffset + wavAudio.byteLength)
    return transcribe(bytes as ArrayBuffer)
  })
}
