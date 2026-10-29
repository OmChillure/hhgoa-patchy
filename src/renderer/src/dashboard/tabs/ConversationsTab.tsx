import type { ReactElement } from 'react'
import type { PatchyEvent } from '../../../../shared/events'
import { formatEventTime } from '../EventRow'

type TurnDetail = {
  question?: string
  reply?: string
  error?: string
  providerName?: string
  durationMs?: number
  screenshotThumbnail?: string
  steps?: { say: string; shapeCount: number }[]
}

export function ConversationsTab({ events }: { events: PatchyEvent[] }): ReactElement {
  const turns = events.filter((event) => event.kind === 'turn').reverse()

  if (turns.length === 0) {
    return <p className="p-8 text-center text-sm text-zinc-400">No conversations yet. Ask Patchy something on the Home tab.</p>
  }

  return (
    <ul className="flex flex-col gap-3">
      {turns.map((turn) => {
        const detail = (turn.detail ?? {}) as TurnDetail
        return (
          <li key={turn.id} className="flex gap-5 rounded-2xl border border-zinc-200 p-5">
            <div className="min-w-0 flex-1">
              <p className="font-medium text-zinc-900">{detail.question ?? turn.title}</p>
              {detail.error ? (
                <p className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{detail.error}</p>
              ) : (
                <>
                  {detail.steps && detail.steps.length > 0 && (
                    <ol className="mt-2 flex list-decimal flex-col gap-1 pl-5 text-sm text-zinc-700">
                      {detail.steps.map((step, stepIndex) => (
                        <li key={stepIndex}>{step.say}</li>
                      ))}
                    </ol>
                  )}
                  <p className="mt-2 text-sm leading-relaxed text-zinc-700">{detail.reply}</p>
                </>
              )}
              <p className="mt-3 text-xs text-zinc-400">
                {[
                  formatEventTime(turn.time),
                  detail.providerName,
                  detail.durationMs !== undefined ? `${(detail.durationMs / 1000).toFixed(1)}s` : undefined,
                  detail.screenshotThumbnail ? 'with screenshot' : undefined,
                  detail.steps && detail.steps.length > 0 ? `drew ${detail.steps.length} steps` : undefined
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
            {detail.screenshotThumbnail && (
              <img
                src={detail.screenshotThumbnail}
                alt="What Patchy saw"
                className="h-24 w-auto shrink-0 rounded-lg border border-zinc-200 object-cover"
              />
            )}
          </li>
        )
      })}
    </ul>
  )
}
