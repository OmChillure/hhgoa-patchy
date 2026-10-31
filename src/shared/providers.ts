export type ProviderId = 'claude-cli' | 'anthropic-api' | 'codex-cli' | 'grok-cli'

export type ProviderStatus = {
  id: ProviderId
  name: string
  vendor: string
  installed: boolean
  loggedIn: boolean
  /** e.g. "Pro · you@example.com" or "ChatGPT". Never a token. */
  account?: string
  binaryPath?: string
  supportsImages: boolean
  /** Why detection failed, shown in the Providers tab. */
  problem?: string
  /** Official commands for this platform, shown so the user knows what the terminal will run. */
  installCommand: string
  loginCommand: string
}

export type TerminalPurpose = 'install' | 'login'

export type AskResult =
  | { ok: true; turnId: string; say: string; providerId: ProviderId; providerName: string; durationMs: number }
  | { ok: false; turnId: string; error: string; providerId?: ProviderId; providerName?: string }

export type PatchySettings = {
  activeProviderId: ProviderId | null
}
