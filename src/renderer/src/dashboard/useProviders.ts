import { useCallback, useEffect, useState } from 'react'
import type { PatchySettings, ProviderId, ProviderStatus } from '../../../shared/providers'

type UseProvidersResult = {
  providers: ProviderStatus[] | null
  settings: PatchySettings | null
  isRefreshing: boolean
  refresh: () => Promise<void>
  setActiveProvider: (providerId: ProviderId) => Promise<void>
  /** The provider Patchy will use: the chosen one if ready, else the first ready one. */
  activeProvider: ProviderStatus | undefined
}

export function useProviders(): UseProvidersResult {
  const [providers, setProviders] = useState<ProviderStatus[] | null>(null)
  const [settings, setSettings] = useState<PatchySettings | null>(null)
  const [isRefreshing, setIsRefreshing] = useState(false)

  const load = useCallback(async (forceRefresh: boolean) => {
    setIsRefreshing(true)
    try {
      const [loadedProviders, loadedSettings] = await Promise.all([
        window.patchy.listProviders(forceRefresh),
        window.patchy.getSettings()
      ])
      setProviders(loadedProviders)
      setSettings(loadedSettings)
    } finally {
      setIsRefreshing(false)
    }
  }, [])

  useEffect(() => {
    void load(false)
  }, [load])

  const setActiveProvider = useCallback(async (providerId: ProviderId) => {
    setSettings(await window.patchy.setActiveProvider(providerId))
  }, [])

  const readyProviders = providers?.filter((provider) => provider.installed && provider.loggedIn) ?? []
  const activeProvider =
    readyProviders.find((provider) => provider.id === settings?.activeProviderId) ?? readyProviders[0]

  return { providers, settings, isRefreshing, refresh: () => load(true), setActiveProvider, activeProvider }
}
