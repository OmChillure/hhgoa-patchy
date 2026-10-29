import { useState, type ReactElement } from 'react'
import type { ActionDetail } from '../../../../shared/actions'
import type { PatchyEvent } from '../../../../shared/events'
import { ItineraryCard } from '../ItineraryCard'

const SITE_LABELS: Record<string, string> = {
  swiggy: 'Swiggy',
  zomato: 'Zomato',
  google_flights: 'Google Flights',
  skyscanner: 'Skyscanner',
  ixigo_trains: 'ixigo Trains',
  redbus: 'redBus',
  booking: 'Booking.com',
  makemytrip_hotels: 'MakeMyTrip Hotels'
}

export type ActionsTabProps = {
  events: PatchyEvent[]
}

export function ActionsTab({ events }: ActionsTabProps): ReactElement {
  const [respondingId, setRespondingId] = useState<string | null>(null)

  // Newest actions first
  const actionEvents = events.filter((e) => e.kind === 'action').slice().reverse()

  async function handleRespond(actionId: string, approve: boolean): Promise<void> {
    setRespondingId(actionId)
    try {
      if (window.patchy?.respondAction) {
        await window.patchy.respondAction(actionId, approve)
      }
    } finally {
      setRespondingId(null)
    }
  }

  function getStatusBadge(status?: string): ReactElement {
    switch (status) {
      case 'proposed':
        return <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">Proposed</span>
      case 'approved':
        return <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-800">Approved</span>
      case 'done':
        return <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800">Done</span>
      case 'failed':
        return <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-medium text-rose-800">Failed</span>
      case 'rejected':
        return <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-600">Rejected</span>
      default:
        return <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-600">Pending</span>
    }
  }

  if (actionEvents.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-8 text-center">
        <div className="mb-3 flex size-12 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
          <svg className="size-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        </div>
        <h3 className="text-base font-semibold text-zinc-900">No actions yet</h3>
        <p className="mt-1 max-w-sm text-sm text-zinc-500">
          When Patchy proposes opening tabs, finding food, or booking trips, they will appear here for your review and approval.
        </p>
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col overflow-y-auto p-6">
      <div className="mb-6">
        <h2 className="text-xl font-bold tracking-tight text-zinc-900">Actions</h2>
        <p className="text-sm text-zinc-500">Approve or reject actions Patchy proposes to perform.</p>
      </div>

      <div className="space-y-4">
        {actionEvents.map((event) => {
          const detail = (event.detail ?? {}) as Partial<ActionDetail>
          const actionId = detail.actionId ?? event.id
          const isProposed = event.status === 'proposed'
          const isProcessing = respondingId === actionId

          return (
            <div key={event.id} className="rounded-xl border border-zinc-200/80 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-semibold text-zinc-900">{event.title}</h3>
                    {getStatusBadge(event.status)}
                  </div>
                  {detail.reason && <p className="mt-1 text-sm text-zinc-600">{detail.reason}</p>}
                </div>

                <div className="text-right text-xs text-zinc-400">
                  {new Date(event.time).toLocaleTimeString()}
                </div>
              </div>

              {/* Searches list if present */}
              {Array.isArray(detail.searches) && detail.searches.length > 0 && (
                <div className="mt-4 rounded-lg border border-zinc-100 bg-zinc-50/60 p-3">
                  <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">Tabs to open</h4>
                  <ul className="space-y-1.5 text-xs text-zinc-700">
                    {detail.searches.map((search, idx) => (
                      <li key={idx} className="flex items-center gap-2">
                        <span className="font-semibold text-violet-700">
                          {SITE_LABELS[search.site] ?? search.site}:
                        </span>
                        <span>
                          {'query' in search
                            ? `Search "${search.query}"${search.city ? ` in ${search.city}` : ''}`
                            : 'from' in search
                              ? `${search.from} → ${search.to} on ${search.date}`
                              : 'city' in search
                                ? `Hotels in ${search.city} (${search.checkIn} to ${search.checkOut})`
                                : JSON.stringify(search)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Itinerary if present */}
              {detail.itinerary && (
                <div className="mt-4">
                  <ItineraryCard itinerary={detail.itinerary} />
                </div>
              )}

              {/* Action buttons for proposed state */}
              {isProposed && (
                <div className="mt-4 flex items-center justify-end gap-2 border-t border-zinc-100 pt-3">
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => handleRespond(actionId, false)}
                    className="cursor-pointer rounded-lg border border-zinc-200 px-3.5 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 disabled:opacity-50"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => handleRespond(actionId, true)}
                    className="cursor-pointer rounded-lg bg-violet-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-violet-700 disabled:opacity-50"
                  >
                    {isProcessing ? 'Processing...' : 'Approve & Open'}
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
