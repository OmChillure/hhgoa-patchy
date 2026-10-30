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
import { ComingSoonTab } from './tabs/ComingSoonTab'
import { ConversationsTab } from './tabs/ConversationsTab'
import { HomeTab } from './tabs/HomeTab'
import { LogsTab } from './tabs/LogsTab'
import { ProvidersTab } from './tabs/ProvidersTab'
import type { DashboardTabId } from '../../../shared/patchy-api'
import { SignInScreen } from './SignInScreen'
import { useAccount } from './useAccount'
import { useEvents } from './useEvents'

type TabId = DashboardTabId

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
  const events = useEvents()
  const account = useAccount()

  // Main switches tabs when it has something to show, e.g. a plan the user just approved.
  useEffect(() => window.patchy.onNavigateDashboard(setActiveTabId), [])

  if (!account) return <div className="h-full bg-white" />
  // With accounts on (Supabase in .env), everything Patchy does belongs to a signed-in user.
  if (account.configured && !account.signedIn) return <SignInScreen account={account} />

  const activeTab = tabs.find((tab) => tab.id === activeTabId)!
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
        return (
          <ComingSoonTab
            buildStep={6}
            description="Everything Patchy proposes or does: drawings, tabs opened, itineraries. Approve or reject here."
          />
        )
      case 'providers':
        return <ProvidersTab />
      case 'plan':
        return <ComingSoonTab buildStep={7} description="Free vs Pro, upgrade with Dodo Payments, and your license key." />
      case 'settings':
        return <ComingSoonTab buildStep={4} description="Hotkey, voice (Wispr Flow, ElevenLabs), and how the buddy looks." />
    }
  }

  return (
    <div className="flex h-full">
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

        <div className="mt-auto flex flex-col gap-3 px-3">
          {account.signedIn && (
            <div className="rounded-xl border border-zinc-200 bg-white px-3 py-2.5">
              <div className="truncate text-xs font-medium text-zinc-800" title={account.email}>
                {account.email}
              </div>
              <div className="mt-1 flex gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => void window.patchy.openWebsite('/account')}
                  className="cursor-pointer text-violet-700 hover:underline"
                >
                  Account
                </button>
                <button
                  type="button"
                  onClick={() => void window.patchy.signOut()}
                  className="cursor-pointer text-zinc-500 hover:text-zinc-800 hover:underline"
                >
                  Sign out
                </button>
              </div>
            </div>
          )}
          <p className="text-xs text-zinc-400">Inspired by Clicky</p>
        </div>
      </nav>

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="border-b border-zinc-100 px-8 py-5">
          <h1 className="text-xl font-semibold tracking-tight">{activeTab.label}</h1>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-8 py-6">{renderActiveTab()}</div>
      </main>
    </div>
  )
}
