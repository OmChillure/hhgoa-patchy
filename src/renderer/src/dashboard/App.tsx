import { useEffect, useState, type ReactElement } from 'react'
import {
  ActionsIcon,
  ConversationsIcon,
  HomeIcon,
  LogsIcon,
  PlanIcon,
  ProvidersIcon,
  SettingsIcon
} from './icons'
import { ActionsTab } from './tabs/ActionsTab'
import { ConversationsTab } from './tabs/ConversationsTab'
import { HomeTab } from './tabs/HomeTab'
import { LogsTab } from './tabs/LogsTab'
import { PlanTab } from './tabs/PlanTab'
import { ProvidersTab } from './tabs/ProvidersTab'
import { SettingsTab } from './tabs/SettingsTab'
import { OnboardingModal } from './OnboardingModal'
import { useEvents } from './useEvents'

type TabId = 'home' | 'conversations' | 'actions' | 'logs' | 'providers' | 'plan' | 'settings'

const tabs: { id: TabId; label: string; icon: () => ReactElement }[] = [
  { id: 'home', label: 'Home', icon: HomeIcon },
  { id: 'conversations', label: 'Conversations', icon: ConversationsIcon },
  { id: 'actions', label: 'Actions', icon: ActionsIcon },
  { id: 'logs', label: 'Logs', icon: LogsIcon },
  { id: 'providers', label: 'Providers', icon: ProvidersIcon },
  { id: 'plan', label: 'Plan', icon: PlanIcon },
  { id: 'settings', label: 'Settings', icon: SettingsIcon }
]

export function App(): ReactElement {
  const [activeTabId, setActiveTabId] = useState<TabId>('home')
  const [showOnboarding, setShowOnboarding] = useState(false)
  const events = useEvents()

  useEffect(() => {
    if (window.patchy?.getSettings) {
      window.patchy.getSettings().then((settings) => {
        if (!settings.onboardingDone) {
          setShowOnboarding(true)
        }
      }).catch(console.error)
    }
  }, [])

  const pendingActionCount = events.filter((event) => event.kind === 'action' && event.status === 'proposed').length
  const errorCount = events.filter((event) => event.level === 'error').length

  function renderActiveTab(): ReactElement {
    switch (activeTabId) {
      case 'home':
        return <HomeTab events={events} onOpenProviders={() => setActiveTabId('providers')} />
      case 'logs':
        return <LogsTab events={events} />
      case 'conversations':
        return <ConversationsTab events={events} />
      case 'actions':
        return <ActionsTab events={events} />
      case 'providers':
        return <ProvidersTab />
      case 'plan':
        return <PlanTab />
      case 'settings':
        return <SettingsTab onRestartOnboarding={() => setShowOnboarding(true)} />
    }
  }

  return (
    <div className="flex h-full">
      {showOnboarding && <OnboardingModal onComplete={() => setShowOnboarding(false)} />}

      <nav className="flex w-56 shrink-0 flex-col border-r border-zinc-100 bg-zinc-50/60 px-3 py-5">
        <div className="mb-6 flex items-center gap-2.5 px-2">
          <span className="relative flex size-7 items-center justify-center rounded-full bg-violet-600">
            <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-white" />
          </span>
          <span className="text-base font-semibold tracking-tight">Patchy</span>
        </div>

        <ul className="flex flex-col gap-0.5">
          {tabs.map((tab) => {
            const TabIcon = tab.icon
            const isActive = tab.id === activeTabId
            const badgeCount = tab.id === 'actions' ? pendingActionCount : tab.id === 'logs' ? errorCount : 0
            return (
              <li key={tab.id}>
                <button
                  type="button"
                  onClick={() => setActiveTabId(tab.id)}
                  className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                    isActive
                      ? 'bg-white font-medium text-zinc-900 shadow-sm ring-1 ring-zinc-200'
                      : 'text-zinc-600 hover:bg-white/70 hover:text-zinc-900'
                  }`}
                >
                  <span className={isActive ? 'text-violet-600' : 'text-zinc-400'}>
                    <TabIcon />
                  </span>
                  <span className="flex-1 text-left">{tab.label}</span>
                  {badgeCount > 0 && (
                    <span
                      className={`rounded-full px-1.5 text-[11px] font-medium ${
                        tab.id === 'logs' ? 'bg-rose-100 text-rose-700' : 'bg-violet-100 text-violet-700'
                      }`}
                    >
                      {badgeCount}
                    </span>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      </nav>

      <main className="flex-1 overflow-hidden bg-white">{renderActiveTab()}</main>
    </div>
  )
}
