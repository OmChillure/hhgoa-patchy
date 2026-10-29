import { useEffect, useState, type FormEvent, type ReactElement } from 'react'
import type { PatchyEvent } from '../../../../shared/events'
import type { AppInfo } from '../../../../shared/patchy-api'
import type { AskResult } from '../../../../shared/providers'
import { EventRow } from '../EventRow'
import { useProviders } from '../useProviders'

const sessionLabels: Record<string, string> = {
  x11: 'Linux (X11)',
  wayland: 'Linux (Wayland)',
  windows: 'Windows',
  macos: 'macOS',
  unknown: 'Unknown session'
}

function StatusPill({ label, value }: { label: string; value: string }): ReactElement {
  return (
    <div className="rounded-xl border border-zinc-200 px-4 py-3">
      <div className="text-xs text-zinc-400">{label}</div>
      <div className="mt-0.5 truncate text-sm font-medium text-zinc-800">{value}</div>
    </div>
  )
}

type HomeTabProps = {
  events: PatchyEvent[]
  onOpenProviders: () => void
}

export function HomeTab({ events, onOpenProviders }: HomeTabProps): ReactElement {
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null)
  const [question, setQuestion] = useState('')
  const [isAsking, setIsAsking] = useState(false)
  const [lastResult, setLastResult] = useState<AskResult | null>(null)
  const { providers, activeProvider } = useProviders()

  useEffect(() => {
    void window.patchy.getAppInfo().then(setAppInfo)
  }, [])

  async function submitQuestion(formEvent: FormEvent): Promise<void> {
    formEvent.preventDefault()
    if (!question.trim() || isAsking) return
    setIsAsking(true)
    setLastResult(null)
    try {
      const result = await window.patchy.ask(question)
      setLastResult(result)
      if (result.ok) setQuestion('')
    } finally {
      setIsAsking(false)
    }
  }

  const noProviderReady = providers !== null && !activeProvider
  const latestEvents = events.slice(-6).reverse()

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-2xl border border-violet-100 bg-gradient-to-br from-violet-50 to-white p-6">
        <div className="flex items-center gap-3">
          <span className="relative flex size-3">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-violet-400 opacity-60" />
            <span className="relative inline-flex size-3 rounded-full bg-violet-600" />
          </span>
          <h2 className="text-lg font-semibold">Patchy is running</h2>
          <button
            type="button"
            onClick={() => {
              void window.patchy.resetConversation()
              setLastResult(null)
            }}
            title="Patchy remembers your last few questions for follow-ups. This starts fresh."
            className="ml-auto cursor-pointer rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs text-zinc-600 hover:bg-zinc-50"
          >
            New conversation
          </button>
          {activeProvider && (
            <button
              type="button"
              onClick={onOpenProviders}
              className="cursor-pointer rounded-full border border-violet-200 bg-white px-3 py-1 text-xs text-violet-700 hover:bg-violet-50"
            >
              Using {activeProvider.name}
            </button>
          )}
        </div>

        <form onSubmit={(formEvent) => void submitQuestion(formEvent)} className="mt-5 flex gap-2">
          <input
            value={question}
            onChange={(inputEvent) => setQuestion(inputEvent.target.value)}
            disabled={isAsking || noProviderReady}
            placeholder={noProviderReady ? 'Log in to an AI provider first' : 'Ask Patchy anything…'}
            className="h-11 flex-1 rounded-xl border border-zinc-200 bg-white px-4 text-sm outline-none placeholder:text-zinc-400 focus:border-violet-400 focus:ring-2 focus:ring-violet-100 disabled:cursor-not-allowed disabled:bg-zinc-50"
          />
          <button
            type="submit"
            disabled={isAsking || noProviderReady || !question.trim()}
            className="h-11 cursor-pointer rounded-xl bg-violet-600 px-5 text-sm font-medium text-white hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isAsking ? 'Thinking…' : 'Ask'}
          </button>
        </form>

        {!noProviderReady && (
          <p className="mt-3 text-sm text-zinc-500">
            To ask about what's on your screen, press <kbd className="rounded border border-zinc-200 bg-white px-1.5 py-0.5 font-mono text-xs">Ctrl+Space</kbd>{' '}
            anywhere, or{' '}
            <button type="button" onClick={() => void window.patchy.openAskPopup()} className="cursor-pointer font-medium text-violet-700 underline">
              open the screen question box
            </button>
            .
          </p>
        )}

        {noProviderReady && (
          <p className="mt-3 text-sm text-zinc-600">
            No AI provider is ready.{' '}
            <button type="button" onClick={onOpenProviders} className="cursor-pointer font-medium text-violet-700 underline">
              Set one up in Providers
            </button>
          </p>
        )}

        {isAsking && (
          <div className="mt-4 flex items-center gap-2 text-sm text-zinc-500">
            <span className="size-4 animate-spin rounded-full border-2 border-violet-200 border-t-violet-600" />
            {activeProvider?.name ?? 'Patchy'} is thinking…
          </div>
        )}

        {lastResult && (
          <div
            className={`mt-4 rounded-xl px-4 py-3 text-sm leading-relaxed ${
              lastResult.ok ? 'border border-zinc-200 bg-white text-zinc-800' : 'bg-rose-50 text-rose-700'
            }`}
          >
            {lastResult.ok ? lastResult.say : lastResult.error}
            {lastResult.ok && (
              <span className="mt-1 block text-xs text-zinc-400">
                {lastResult.providerName} · {(lastResult.durationMs / 1000).toFixed(1)}s
              </span>
            )}
          </div>
        )}
      </section>

      {appInfo?.sessionType === 'wayland' && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          You're on Wayland. For the full buddy that follows your cursor, log into <b>Ubuntu on Xorg</b> (gear icon on
          the login screen).
        </div>
      )}

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatusPill label="Version" value={appInfo ? `v${appInfo.version}` : '…'} />
        <StatusPill label="System" value={appInfo ? (sessionLabels[appInfo.sessionType] ?? appInfo.sessionType) : '…'} />
        <StatusPill label="AI provider" value={providers === null ? 'Checking…' : (activeProvider?.name ?? 'Not set up')} />
        <StatusPill label="Events recorded" value={String(events.length)} />
      </section>

      <section>
        <h3 className="mb-2 text-sm font-medium text-zinc-500">Recent activity</h3>
        <ul className="rounded-xl border border-zinc-200">
          {latestEvents.map((event) => (
            <EventRow key={event.id} event={event} />
          ))}
        </ul>
      </section>
    </div>
  )
}
