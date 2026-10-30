import { useEffect, useState, type FormEvent, type ReactElement } from 'react'
import type { PatchyEvent } from '../../../../shared/events'
import type { AppInfo } from '../../../../shared/patchy-api'
import type { AskResult } from '../../../../shared/providers'
import type { GuideGraphStats } from '../../../../shared/guide-graph'
import type { VoiceStatus } from '../../../../shared/voice'
import { BarWall } from '../BarWall'
import { EventRow } from '../EventRow'
import { useProviders } from '../useProviders'

const sessionLabels: Record<string, string> = {
  x11: 'Linux (X11)',
  wayland: 'Linux (Wayland)',
  windows: 'Windows',
  macos: 'macOS',
  unknown: 'Unknown session'
}

/** What the TigerGraph Guide Graph has learned from everyone's guides. Hidden until TigerGraph is set up. */
function GuideGraphCard(): ReactElement | null {
  const [stats, setStats] = useState<GuideGraphStats | null>(null)

  useEffect(() => {
    const load = (): void => void window.patchy.getGuideGraphStats().then(setStats)
    load()
    const timer = window.setInterval(load, 30_000) // new guides land in the graph while Patchy runs
    return () => window.clearInterval(timer)
  }, [])

  if (!stats || !stats.configured) return null
  return (
    <section className="rounded-2xl border border-line bg-panel p-5">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-white">Guide Graph</h3>
        <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-zinc-500">TigerGraph</span>
      </div>
      {'error' in stats ? (
        <p className="mt-3 text-sm text-amber-200">Can't reach TigerGraph right now: {stats.error}</p>
      ) : (
        <>
          <p className="mt-1 text-xs text-zinc-500">Every guide becomes a path, so the next one knows the way.</p>
          <div className="mt-4 flex gap-8">
            <div>
              <div className="text-3xl font-extralight text-white">{stats.totalRuns}</div>
              <div className="text-xs text-zinc-500">guides learned</div>
            </div>
            <div>
              <div className="text-3xl font-extralight text-white">
                {stats.totalRuns > 0 ? Math.round((stats.finishedRuns / stats.totalRuns) * 100) : 0}%
              </div>
              <div className="text-xs text-zinc-500">finished</div>
            </div>
          </div>
          {stats.topTopics.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {stats.topTopics.map((topic) => (
                <span key={topic.word} className="rounded-full border border-blue-500/25 bg-blue-500/10 px-2.5 py-1 text-xs text-blue-200">
                  {topic.word} <span className="text-blue-300/60">· {topic.runs}</span>
                </span>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  )
}

function StatusPill({ label, value }: { label: string; value: string }): ReactElement {
  return (
    <div className="rounded-xl border border-line bg-panel px-4 py-3">
      <div className="text-xs text-zinc-500">{label}</div>
      <div className="mt-0.5 truncate text-sm font-medium text-zinc-100">{value}</div>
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
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus | null>(null)
  const { providers, activeProvider } = useProviders()

  useEffect(() => {
    void window.patchy.getAppInfo().then(setAppInfo)
    void window.patchy.getVoiceStatus().then(setVoiceStatus)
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
      <section className="relative overflow-hidden rounded-2xl border border-blue-500/20 bg-gradient-to-br from-blue-950/50 to-panel p-6 pb-24 [&>*:not(:first-child)]:relative">
        <BarWall className="absolute inset-x-0 bottom-0 h-28 opacity-60" barCount={32} dip={40} />
        <div className="relative flex items-center gap-3">
          <span className="relative flex size-3">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-blue-400 opacity-60" />
            <span className="relative inline-flex size-3 rounded-full bg-blue-600" />
          </span>
          <h2 className="text-2xl font-light tracking-[-0.02em] text-white">Patchy is running</h2>
          <button
            type="button"
            onClick={() => {
              void window.patchy.resetConversation()
              setLastResult(null)
            }}
            title="Patchy remembers your last few questions for follow-ups. This starts fresh."
            className="ml-auto cursor-pointer rounded-full border border-line bg-white/[0.03] px-3 py-1 text-xs text-zinc-400 hover:bg-white/[0.06]"
          >
            New conversation
          </button>
          {activeProvider && (
            <button
              type="button"
              onClick={onOpenProviders}
              className="cursor-pointer rounded-full border border-blue-500/30 bg-white/[0.03] px-3 py-1 text-xs text-blue-300 hover:bg-blue-500/10"
            >
              Using {activeProvider.name}
            </button>
          )}
        </div>

        <form onSubmit={(formEvent) => void submitQuestion(formEvent)} className="relative mt-6 flex gap-2">
          <input
            value={question}
            onChange={(inputEvent) => setQuestion(inputEvent.target.value)}
            disabled={isAsking || noProviderReady}
            placeholder={noProviderReady ? 'Log in to an AI provider first' : 'Ask Patchy anything…'}
            className="h-11 flex-1 rounded-full border border-white/10 bg-black/50 px-5 text-sm text-white outline-none backdrop-blur placeholder:text-zinc-500 focus:border-blue-500/60 focus:ring-4 focus:ring-blue-500/15 disabled:cursor-not-allowed disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={isAsking || noProviderReady || !question.trim()}
            className="h-11 cursor-pointer rounded-full bg-white px-6 text-sm font-medium text-black transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isAsking ? 'Thinking…' : 'Ask'}
          </button>
        </form>

        {!noProviderReady && (
          <p className="mt-3 text-sm text-zinc-500">
            To ask about what's on your screen, press <kbd className="rounded border border-line bg-white/[0.03] px-1.5 py-0.5 font-mono text-xs">Ctrl+Space</kbd>{' '}
            anywhere, or{' '}
            <button type="button" onClick={() => void window.patchy.openAskPopup()} className="cursor-pointer font-medium text-blue-300 underline">
              open the screen question box
            </button>
            .
          </p>
        )}

        {noProviderReady && (
          <p className="mt-3 text-sm text-zinc-400">
            No AI provider is ready.{' '}
            <button type="button" onClick={onOpenProviders} className="cursor-pointer font-medium text-blue-300 underline">
              Set one up in Providers
            </button>
          </p>
        )}

        {isAsking && (
          <div className="mt-4 flex items-center gap-2 text-sm text-zinc-500">
            <span className="size-4 animate-spin rounded-full border-2 border-blue-500/30 border-t-blue-400" />
            {activeProvider?.name ?? 'Patchy'} is thinking…
          </div>
        )}

        {lastResult && (
          <div
            className={`mt-4 rounded-xl px-4 py-3 text-sm leading-relaxed ${
              lastResult.ok ? 'border border-line bg-white/[0.03] text-zinc-100' : 'bg-rose-500/10 text-rose-300'
            }`}
          >
            {lastResult.ok ? lastResult.say : lastResult.error}
            {lastResult.ok && (
              <span className="mt-1 block text-xs text-zinc-500">
                {lastResult.providerName} · {(lastResult.durationMs / 1000).toFixed(1)}s
              </span>
            )}
          </div>
        )}
      </section>

      {appInfo?.sessionType === 'wayland' && (
        <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
          You're on Wayland. For the full buddy that follows your cursor, log into <b>Ubuntu on Xorg</b> (gear icon on
          the login screen).
        </div>
      )}

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatusPill label="Version" value={appInfo ? `v${appInfo.version}` : '…'} />
        <StatusPill label="System" value={appInfo ? (sessionLabels[appInfo.sessionType] ?? appInfo.sessionType) : '…'} />
        <StatusPill label="AI provider" value={providers === null ? 'Checking…' : (activeProvider?.name ?? 'Not set up')} />
        <StatusPill
          label="Voice"
          value={voiceStatus === null ? '…' : voiceStatus.available ? `${voiceStatus.providerName}${voiceStatus.fallbackName ? ' + fallback' : ''}` : 'Off (no key)'}
        />
        <StatusPill label="Events recorded" value={String(events.length)} />
      </section>

      <GuideGraphCard />

      <section>
        <h3 className="mb-2 text-sm font-medium text-zinc-500">Recent activity</h3>
        <ul className="overflow-hidden rounded-xl border border-line bg-panel">
          {latestEvents.map((event) => (
            <EventRow key={event.id} event={event} />
          ))}
        </ul>
      </section>
    </div>
  )
}
