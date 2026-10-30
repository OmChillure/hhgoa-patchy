import { useMemo, useState, type ReactElement } from 'react'
import type { PatchyEvent, PatchyEventLevel } from '../../../../shared/events'
import { EventRow } from '../EventRow'

type LevelFilter = 'all' | PatchyEventLevel

const levelFilters: { value: LevelFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'info', label: 'Info' },
  { value: 'warn', label: 'Warnings' },
  { value: 'error', label: 'Errors' },
  { value: 'debug', label: 'Debug' }
]

export function LogsTab({ events }: { events: PatchyEvent[] }): ReactElement {
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('all')
  const [searchText, setSearchText] = useState('')

  const visibleEvents = useMemo(() => {
    const normalizedSearch = searchText.trim().toLowerCase()
    return events
      .filter((event) => levelFilter === 'all' || event.level === levelFilter)
      .filter((event) => normalizedSearch === '' || event.title.toLowerCase().includes(normalizedSearch))
      .reverse() // newest first
  }, [events, levelFilter, searchText])

  return (
    <div className="flex h-full flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex rounded-full border border-line p-0.5">
          {levelFilters.map((filter) => (
            <button
              key={filter.value}
              type="button"
              onClick={() => setLevelFilter(filter.value)}
              className={`cursor-pointer rounded-full px-3 py-1 text-sm transition-colors ${
                levelFilter === filter.value ? 'bg-white font-medium text-black' : 'text-zinc-400 hover:bg-white/[0.08]'
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={searchText}
          onChange={(inputEvent) => setSearchText(inputEvent.target.value)}
          placeholder="Search logs"
          className="h-9 w-64 rounded-lg border border-line px-3 text-sm outline-none bg-white/[0.03] text-white placeholder:text-zinc-500 focus:border-blue-500/60 focus:ring-2 focus:ring-blue-500/20"
        />
        <span className="ml-auto text-sm text-zinc-500">{visibleEvents.length} events</span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-line">
        {visibleEvents.length === 0 ? (
          <p className="p-8 text-center text-sm text-zinc-500">No events match.</p>
        ) : (
          <ul>
            {visibleEvents.map((event) => (
              <EventRow key={event.id} event={event} />
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
