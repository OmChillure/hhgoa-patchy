import type { ProviderId, ProviderStatus } from '../../shared/providers'
import { logInfo } from '../events'
import { anthropicApiProvider } from './anthropic-api'
import { claudeCliProvider } from './claude-cli'
import { codexCliProvider } from './codex-cli'
import { grokCliProvider } from './grok-cli'
import type { Provider } from './types'

/** In order of preference when picking a default. */
export const allProviders: Provider[] = [
  claudeCliProvider,
  anthropicApiProvider,
  codexCliProvider,
  grokCliProvider
]

const DETECTION_CACHE_MS = 30_000

let cachedStatuses: ProviderStatus[] | null = null
let cachedAt = 0
let detectionInProgress: Promise<ProviderStatus[]> | null = null

export function getProvider(providerId: ProviderId): Provider | undefined {
  return allProviders.find((provider) => provider.id === providerId)
}

/** Detects every provider in parallel. Concurrent callers share one detection run. */
export async function detectProviders(forceRefresh = false): Promise<ProviderStatus[]> {
  const cacheIsFresh = cachedStatuses && Date.now() - cachedAt < DETECTION_CACHE_MS
  if (!forceRefresh && cacheIsFresh) return cachedStatuses!
  if (detectionInProgress) return detectionInProgress

  detectionInProgress = Promise.all(
    allProviders.map(async (provider): Promise<ProviderStatus> => ({
      ...(await provider.detect()),
      installCommand: process.platform === 'win32' ? provider.installCommand.windows : provider.installCommand.posix,
      loginCommand: provider.loginCommand
    }))
  )
    .then((statuses) => {
      cachedStatuses = statuses
      cachedAt = Date.now()
      logInfo('Detected AI providers', {
        providers: statuses.map((status) => ({
          id: status.id,
          installed: status.installed,
          loggedIn: status.loggedIn,
          problem: status.problem
        }))
      })
      return statuses
    })
    .finally(() => {
      detectionInProgress = null
    })

  return detectionInProgress
}

/** Stops anything providers started ahead of time (pre-started CLIs), e.g. when Patchy quits. */
export function coolDownProviders(): void {
  for (const provider of allProviders) provider.coolDown?.()
}
