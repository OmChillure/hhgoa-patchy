import { useState, type ReactElement } from 'react'
import type { AskResult, ProviderStatus, TerminalPurpose } from '../../../../shared/providers'
import { useProviders } from '../useProviders'

function StatusBadge({ isGood, goodLabel, badLabel }: { isGood: boolean; goodLabel: string; badLabel: string }): ReactElement {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
        isGood ? 'bg-emerald-500/10 text-emerald-300' : 'bg-white/[0.06] text-zinc-500'
      }`}
    >
      {isGood ? goodLabel : badLabel}
    </span>
  )
}

type ProviderCardProps = {
  provider: ProviderStatus
  isActive: boolean
  onUse: () => void
  onOpenTerminal: (purpose: TerminalPurpose) => void
}

function ProviderCard({ provider, isActive, onUse, onOpenTerminal }: ProviderCardProps): ReactElement {
  const [isTesting, setIsTesting] = useState(false)
  const [testResult, setTestResult] = useState<AskResult | null>(null)
  const isReady = provider.installed && provider.loggedIn

  async function runTest(): Promise<void> {
    setIsTesting(true)
    setTestResult(null)
    try {
      setTestResult(await window.patchy.testProvider(provider.id))
    } finally {
      setIsTesting(false)
    }
  }

  const terminalPurpose: TerminalPurpose | null = !provider.installed ? 'install' : !provider.loggedIn ? 'login' : null
  const terminalCommand = terminalPurpose === 'install' ? provider.installCommand : provider.loginCommand

  return (
    <div className={`flex flex-col rounded-2xl border bg-panel p-5 ${isActive ? 'border-blue-500/50 ring-2 ring-blue-500/20' : 'border-line'}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-medium text-white">{provider.name}</h3>
          <p className="text-xs text-zinc-500">{provider.vendor}</p>
        </div>
        {isActive && <span className="rounded-full bg-blue-600 px-2 py-0.5 text-xs font-medium text-white">Active</span>}
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5">
        <StatusBadge isGood={provider.installed} goodLabel="Installed" badLabel="Not installed" />
        {provider.installed && <StatusBadge isGood={provider.loggedIn} goodLabel="Logged in" badLabel="Not logged in" />}
        <StatusBadge isGood={provider.supportsImages} goodLabel="Sees your screen" badLabel="Text only" />
      </div>

      {provider.account && <p className="mt-3 truncate text-sm text-zinc-400">{provider.account}</p>}
      {provider.problem && <p className="mt-3 text-xs text-rose-300">{provider.problem}</p>}

      {terminalPurpose && (
        <div className="mt-4">
          <p className="text-xs text-zinc-500">Patchy will open a terminal and run:</p>
          <code className="mt-1 block overflow-x-auto rounded-lg bg-white/[0.04] px-3 py-2 font-mono text-xs text-zinc-300">
            {terminalCommand}
          </code>
        </div>
      )}

      {testResult && (
        <p className={`mt-4 rounded-lg px-3 py-2 text-sm ${testResult.ok ? 'bg-emerald-500/10 text-emerald-200' : 'bg-rose-500/10 text-rose-300'}`}>
          {testResult.ok ? `“${testResult.say}” (${(testResult.durationMs / 1000).toFixed(1)}s)` : testResult.error}
        </p>
      )}

      <div className="mt-auto flex gap-2 pt-5">
        {terminalPurpose && (
          <button
            type="button"
            onClick={() => onOpenTerminal(terminalPurpose)}
            className="cursor-pointer rounded-full bg-white px-4 py-1.5 text-sm font-medium text-black transition hover:bg-zinc-200"
          >
            {terminalPurpose === 'install' ? 'Install' : 'Log in'}
          </button>
        )}
        {isReady && !isActive && (
          <button
            type="button"
            onClick={onUse}
            className="cursor-pointer rounded-full bg-white px-4 py-1.5 text-sm font-medium text-black transition hover:bg-zinc-200"
          >
            Use {provider.name}
          </button>
        )}
        {isReady && (
          <button
            type="button"
            onClick={() => void runTest()}
            disabled={isTesting}
            className="cursor-pointer rounded-full border border-white/15 px-4 py-1.5 text-sm text-zinc-300 hover:bg-white/[0.06] disabled:cursor-wait disabled:opacity-60"
          >
            {isTesting ? 'Testing…' : 'Test'}
          </button>
        )}
      </div>
    </div>
  )
}

export function ProvidersTab(): ReactElement {
  const { providers, isRefreshing, refresh, setActiveProvider, activeProvider } = useProviders()
  const [terminalError, setTerminalError] = useState<string | null>(null)

  async function openTerminal(provider: ProviderStatus, purpose: TerminalPurpose): Promise<void> {
    setTerminalError(null)
    try {
      await window.patchy.openProviderTerminal(provider.id, purpose)
    } catch (error) {
      setTerminalError(String(error))
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-4">
        <p className="max-w-2xl text-sm text-zinc-400">
          Patchy uses the AI you already pay for. It runs the official CLI you're logged into and never reads your login
          tokens. After installing or logging in from the terminal, click Refresh.
        </p>
        <button
          type="button"
          onClick={() => void refresh()}
          disabled={isRefreshing}
          className="ml-auto shrink-0 cursor-pointer rounded-full border border-white/15 px-4 py-1.5 text-sm text-zinc-300 hover:bg-white/[0.06] disabled:cursor-wait disabled:opacity-60"
        >
          {isRefreshing ? 'Checking…' : 'Refresh'}
        </button>
      </div>

      {terminalError && <p className="rounded-lg bg-rose-500/10 px-3 py-2 text-sm text-rose-300">{terminalError}</p>}

      {!providers ? (
        <p className="text-sm text-zinc-500">Looking for Claude Code, Codex and Grok…</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {providers.map((provider) => (
            <ProviderCard
              key={provider.id}
              provider={provider}
              isActive={provider.id === activeProvider?.id}
              onUse={() => void setActiveProvider(provider.id)}
              onOpenTerminal={(purpose) => void openTerminal(provider, purpose)}
            />
          ))}
        </div>
      )}
    </div>
  )
}
