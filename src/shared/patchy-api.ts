import type { BuddyCursorPosition, BuddyUpdate } from './buddy'
import type { PatchyEvent, PatchyEventLevel } from './events'
import type { AskResult, PatchySettings, ProviderId, ProviderStatus, TerminalPurpose } from './providers'

export type PlanStatus = {
  plan: 'free' | 'pro'
  licenseLast4?: string
  validatedAt?: string
  error?: string
}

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

  // Feature extensions (added at the end)
  respondAction: 'actions:respond',
  updateSettings: 'settings:update',
  setSecret: 'settings:set-secret',
  getPlanStatus: 'plan:status',
  activateLicense: 'plan:activate',
  openCheckout: 'plan:checkout'
} as const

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

  // "Ask about my screen" popup
  openAskPopup: () => Promise<void>
  /** Hides the popup, takes a screenshot and asks the active provider. */
  submitAskPopup: (question: string) => Promise<void>
  closeAskPopup: () => Promise<void>

  // Feature extensions
  respondAction: (actionId: string, approve: boolean) => Promise<void>
  updateSettings: (partial: Partial<PatchySettings>) => Promise<PatchySettings>
  setSecret: (name: 'wispr' | 'elevenlabs', value: string) => Promise<{ isSet: boolean }>
  getPlanStatus: () => Promise<PlanStatus>
  activateLicense: (key: string) => Promise<PlanStatus>
  openCheckout: () => Promise<void>
}
