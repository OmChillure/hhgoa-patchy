import type { AccountResult, AccountState, BrowserSignInMode } from './account'
import type { ActionRunResult, ActionWorkflow } from './actions'
import type { BuddyCursorPosition, BuddyUpdate, OverlayRect } from './buddy'
import type { PatchyEvent, PatchyEventLevel } from './events'
import type { GuideGraphStats } from './guide-graph'
import type { AskResult, PatchySettings, ProviderId, ProviderStatus, TerminalPurpose } from './providers'
import type { TranscribeResult, VoiceStatus } from './voice'

export const IPC_CHANNELS = {
  listEvents: 'events:list',
  newEvent: 'events:new',
  logFromRenderer: 'events:log',
  getAppInfo: 'app:info',
  listProviders: 'providers:list',
  setActiveProvider: 'providers:set-active',
  openProviderTerminal: 'providers:open-terminal',
  testProvider: 'providers:test',
  getSettings: 'settings:get',
  ask: 'patchy:ask',
  buddyUpdate: 'buddy:update',
  buddyCursor: 'buddy:cursor',
  getBuddyUpdate: 'buddy:get',
  openAskPopup: 'popup:open',
  submitAskPopup: 'popup:submit',
  closeAskPopup: 'popup:close',
  getPendingWorkflow: 'workflow:get-pending',
  pendingWorkflowChanged: 'workflow:pending-changed',
  respondToWorkflow: 'workflow:respond',
  navigateDashboard: 'dashboard:navigate',
  resetConversation: 'conversation:reset',
  getAccount: 'account:get',
  accountChanged: 'account:changed',
  signIn: 'account:sign-in',
  signUp: 'account:sign-up',
  signOut: 'account:sign-out',
  openWebsite: 'account:open-website',
  startBrowserSignIn: 'account:browser-sign-in',
  cancelBrowserSignIn: 'account:browser-sign-in-cancel',
  getVoiceStatus: 'voice:status',
  transcribe: 'voice:transcribe',
  askPopupHotkey: 'popup:hotkey',
  reportDoneButton: 'overlay:done-button',
  guideNext: 'guide:next',
  getGuideGraphStats: 'guide-graph:stats'
} as const

/** Dashboard tabs main can switch to (e.g. to show a plan). */
export type DashboardTabId = 'home' | 'conversations' | 'actions' | 'logs' | 'providers' | 'plan' | 'settings'

/** A rectangle in CSS pixels. */
export type SelectionRect = { x: number; y: number; width: number; height: number }

export type AppInfo = {
  version: string
  platform: string
  sessionType: string
  electronVersion: string
}

/** The API the preload script exposes to renderers as `window.patchy`. */
export type PatchyApi = {
  listEvents: () => Promise<PatchyEvent[]>
  /** Returns an unsubscribe function. */
  onEvent: (listener: (event: PatchyEvent) => void) => () => void
  log: (level: PatchyEventLevel, title: string, detail?: unknown) => Promise<void>
  getAppInfo: () => Promise<AppInfo>

  /** Detected AI CLIs. Cached for a few seconds unless `refresh` is true. */
  listProviders: (refresh?: boolean) => Promise<ProviderStatus[]>
  setActiveProvider: (providerId: ProviderId) => Promise<PatchySettings>
  /** Opens the user's terminal running the provider's official install or login command. */
  openProviderTerminal: (providerId: ProviderId, purpose: TerminalPurpose) => Promise<void>
  testProvider: (providerId: ProviderId) => Promise<AskResult>
  getSettings: () => Promise<PatchySettings>

  ask: (question: string) => Promise<AskResult>

  // Buddy overlay
  getBuddyUpdate: () => Promise<BuddyUpdate>
  onBuddyUpdate: (listener: (update: BuddyUpdate) => void) => () => void
  onBuddyCursor: (listener: (position: BuddyCursorPosition) => void) => () => void

  // "Ask about my screen" layer
  openAskPopup: () => Promise<void>
  /**
   * Hides the ask layer, takes a screenshot and asks the active provider. `selection` is the box the user
   * drew, in CSS pixels relative to the ask layer's window.
   */
  submitAskPopup: (question: string, selection?: SelectionRect | null) => Promise<void>
  closeAskPopup: () => Promise<void>

  // Action workflows (approval card)
  getPendingWorkflow: () => Promise<ActionWorkflow | null>
  onPendingWorkflowChanged: (listener: (workflow: ActionWorkflow | null) => void) => () => void
  /** Runs (approve) or discards the workflow; resolves with what happened to each action. */
  respondToWorkflow: (workflowId: string, approve: boolean) => Promise<ActionRunResult[]>

  onNavigateDashboard: (listener: (tabId: DashboardTabId) => void) => () => void
  /** Forgets earlier questions so the next one starts a fresh conversation. */
  resetConversation: () => Promise<void>

  // Patchy account (Supabase email login). Every question is saved under the signed-in account.
  getAccount: () => Promise<AccountState>
  onAccountChanged: (listener: (state: AccountState) => void) => () => void
  signIn: (email: string, password: string) => Promise<AccountResult>
  signUp: (email: string, password: string) => Promise<AccountResult>
  signOut: () => Promise<void>
  /** Opens a page of the Patchy website (e.g. "/account") in the user's browser. */
  openWebsite: (path: string) => Promise<void>
  /** Opens the website to sign in or sign up; Patchy signs in by itself when the website is done. */
  startBrowserSignIn: (mode: BrowserSignInMode) => Promise<void>
  cancelBrowserSignIn: () => Promise<void>

  // Voice: speech-to-text runs in main (keys never reach renderers)
  getVoiceStatus: () => Promise<VoiceStatus>
  /** `wavAudio` is 16 kHz mono WAV (see renderer voice/to-wav.ts). */
  transcribe: (wavAudio: ArrayBuffer) => Promise<TranscribeResult>
  /** Ctrl+Space pressed while the ask box is open: send what was said, or close. */
  onAskPopupHotkey: (listener: () => void) => () => void

  // Guide mode's Done button in the (click-through) buddy bubble
  /** Where the Done button is now, or null when it's gone, so main can let clicks reach it. */
  reportDoneButton: (rect: OverlayRect | null) => Promise<void>
  /** "I did this step": Patchy looks at the screen again right away. */
  guideNext: () => Promise<void>

  /** Guides learned in the TigerGraph Guide Graph (all users), for the Home tab. */
  getGuideGraphStats: () => Promise<GuideGraphStats>
}
