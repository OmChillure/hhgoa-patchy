import { useState, type ReactElement } from 'react'
import type { PatchyEvent, PatchyEventLevel } from '../../../shared/events'

const levelBadgeStyles: Record<PatchyEventLevel, string> = {
  debug: 'bg-white/[0.06] text-zinc-500',
  info: 'bg-blue-500/10 text-blue-300',
  warn: 'bg-amber-500/10 text-amber-200',
  error: 'bg-rose-500/10 text-rose-300'
}

export function LevelBadge({ level }: { level: PatchyEventLevel }): ReactElement {
  return (
    <span className={`w-14 shrink-0 rounded-md py-0.5 text-center text-[11px] font-medium uppercase tracking-wide ${levelBadgeStyles[level]}`}>
      {level}
    </span>
  )
}

export function formatEventTime(isoTime: string): string {
  return new Date(isoTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

export function EventRow({ event }: { event: PatchyEvent }): ReactElement {
  const [isExpanded, setIsExpanded] = useState(false)
  const hasDetail = event.detail !== undefined && event.detail !== null

  return (
    <li className="border-b border-white/[0.06] last:border-b-0">
      <button
        type="button"
        onClick={() => hasDetail && setIsExpanded((expanded) => !expanded)}
        className={`flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm ${
          hasDetail ? 'cursor-pointer hover:bg-white/[0.06]' : 'cursor-default'
        }`}
      >
        <span className="w-20 shrink-0 font-mono text-xs text-zinc-500">{formatEventTime(event.time)}</span>
        <LevelBadge level={event.level} />
        <span className="w-14 shrink-0 text-xs text-zinc-500">{event.kind}</span>
        <span className="min-w-0 flex-1 truncate text-zinc-100">{event.title}</span>
        {hasDetail && <span className="text-xs text-zinc-500">{isExpanded ? 'Hide' : 'Details'}</span>}
      </button>
      {isExpanded && hasDetail && (
        <pre className="mx-4 mb-3 overflow-x-auto rounded-lg bg-white/[0.04] p-3 font-mono text-xs text-zinc-400">
          {JSON.stringify(event.detail, null, 2)}
        </pre>
      )}
    </li>
  )
}
