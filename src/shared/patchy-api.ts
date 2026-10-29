import type { PatchyEvent, PatchyEventLevel } from './events'

export const IPC_CHANNELS = {
  listEvents: 'events:list',
  newEvent: 'events:new',
  logFromRenderer: 'events:log',
  getAppInfo: 'app:info'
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
}
