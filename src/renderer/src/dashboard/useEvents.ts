import { useEffect, useState } from 'react'
import type { PatchyEvent } from '../../../shared/events'

/** All Patchy events, oldest first: history from main plus live updates. */
export function useEvents(): PatchyEvent[] {
  const [events, setEvents] = useState<PatchyEvent[]>([])

  useEffect(() => {
    let isMounted = true

    // Subscribe before loading history so nothing recorded in between is missed; merge by id.
    const unsubscribe = window.patchy.onEvent((newEvent) => {
      setEvents((currentEvents) =>
        currentEvents.some((existing) => existing.id === newEvent.id) ? currentEvents : [...currentEvents, newEvent]
      )
    })

    void window.patchy.listEvents().then((history) => {
      if (!isMounted) return
      setEvents((liveEvents) => {
        const historyIds = new Set(history.map((event) => event.id))
        return [...history, ...liveEvents.filter((event) => !historyIds.has(event.id))]
      })
    })

    return () => {
      isMounted = false
      unsubscribe()
    }
  }, [])

  return events
}
