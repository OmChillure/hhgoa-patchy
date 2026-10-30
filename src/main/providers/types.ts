import type { ProviderId, ProviderStatus } from '../../shared/providers'
import type { PatchyReply } from '../reply-schema'

export type ProviderAskRequest = {
  systemPrompt: string
  userText: string
  /** PNG/JPEG on disk. Ignored by providers that can't see images. */
  screenshotPath?: string
  timeoutMs: number
}

/** What a provider reports about itself; the registry adds the install/login commands. */
export type DetectedProviderStatus = Omit<ProviderStatus, 'installCommand' | 'loginCommand'>

export type PlatformCommands = {
  /** macOS and Linux shell command. */
  posix: string
  /** Windows PowerShell command. */
  windows: string
}

/**
 * A logged-in AI CLI on this computer. Patchy runs the official CLI and never reads, copies or
 * sends its token files; detection only checks the binary and the CLI's own status output.
 */
export interface Provider {
  id: ProviderId
  name: string
  vendor: string
  supportsImages: boolean
  installCommand: PlatformCommands
  loginCommand: string
  detect(): Promise<DetectedProviderStatus>
  ask(request: ProviderAskRequest): Promise<PatchyReply>
  /** Optional: get ready for a question with this system prompt (e.g. start the CLI early), so asking is faster. */
  warmUp?(systemPrompt: string): void
  /** Optional: stop anything `warmUp` started (on quit). */
  coolDown?(): void
}
