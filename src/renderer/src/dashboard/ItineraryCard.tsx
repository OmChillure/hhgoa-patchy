import type { ReactElement } from 'react'
import type { Itinerary } from '../../../shared/actions'

export type ItineraryCardProps = {
  itinerary: Itinerary
}

export function ItineraryCard({ itinerary }: ItineraryCardProps): ReactElement {
  return (
    <div className="rounded-xl border border-zinc-200/80 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between border-b border-zinc-100 pb-3">
        <div className="flex items-center gap-2">
          <span className="flex size-7 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
            <svg className="size-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.75}
                d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7"
              />
            </svg>
          </span>
          <h3 className="text-base font-semibold text-zinc-900">{itinerary.title}</h3>
        </div>
        <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-xs font-medium text-violet-700">
          {itinerary.days.length} {itinerary.days.length === 1 ? 'day' : 'days'}
        </span>
      </div>

      <div className="space-y-4">
        {itinerary.days.map((day) => (
          <div key={day.day} className="rounded-lg border border-zinc-100 bg-zinc-50/50 p-3.5">
            <div className="mb-2.5 flex items-center gap-2">
              <span className="rounded bg-violet-600 px-2 py-0.5 text-xs font-semibold text-white">
                Day {day.day}
              </span>
              {day.date && <span className="text-xs font-medium text-zinc-500">{day.date}</span>}
            </div>

            <ul className="space-y-2">
              {day.items.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-xs text-zinc-700">
                  {item.time ? (
                    <span className="min-w-14 shrink-0 font-medium text-violet-600">{item.time}</span>
                  ) : (
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-zinc-400" />
                  )}
                  <span className="flex-1">
                    {item.text}
                    {item.link && (
                      <a
                        href={item.link}
                        target="_blank"
                        rel="noreferrer"
                        className="ml-1.5 inline-flex items-center gap-0.5 font-medium text-violet-600 hover:underline"
                      >
                        view link
                        <svg className="size-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                          />
                        </svg>
                      </a>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  )
}
