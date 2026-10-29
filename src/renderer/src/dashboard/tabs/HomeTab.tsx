import { useEffect, useState, type ReactElement } from 'react'
import type { PatchyEvent } from '../../../../shared/events'
import type { AppInfo } from '../../../../shared/patchy-api'
import { EventRow } from '../EventRow'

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
      <div className="mt-0.5 text-sm font-medium text-zinc-800">{value}</div>
    </div>
  )
}

export function HomeTab({ events }: { events: PatchyEvent[] }): ReactElement {
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null)

  useEffect(() => {
    void window.patchy.getAppInfo().then(setAppInfo)
  }, [])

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
        </div>
        <p className="mt-2 max-w-xl text-sm text-zinc-600">
          Patchy lives in your tray. Soon it will follow your cursor, see your screen, talk with you and draw to explain
          things.
        </p>

        <div className="mt-5 flex gap-2">
          <input
            disabled
            placeholder="Ask Patchy anything… (coming in step 2)"
            className="h-11 flex-1 rounded-xl border border-zinc-200 bg-white px-4 text-sm placeholder:text-zinc-400 disabled:cursor-not-allowed"
          />
          <button
            type="button"
            disabled
            className="h-11 rounded-xl bg-violet-600 px-5 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            Ask
          </button>
        </div>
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
        <StatusPill label="AI provider" value="Not set up yet" />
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
