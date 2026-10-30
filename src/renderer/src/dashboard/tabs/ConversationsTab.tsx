import type { ReactElement } from 'react'
import type { Plan } from '../../../../shared/actions'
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
  actions?: { type: string; title: string }[]
  plans?: Plan[]
}

/** Placeholder plan view; FEATURES.md #2 builds the polished version. */
function PlanView({ plan }: { plan: Plan }): ReactElement {
  return (
    <div className="mt-3 rounded-xl border border-blue-500/20 bg-blue-500/[0.06] p-4">
      <p className="font-semibold text-white">{plan.title}</p>
      {plan.sections.map((section, sectionIndex) => (
        <div key={sectionIndex} className="mt-3">
          <p className="text-sm font-medium text-blue-300">{section.heading}</p>
          <ul className="mt-1 list-disc pl-5 text-sm text-zinc-300">
            {section.items.map((item, itemIndex) => (
              <li key={itemIndex}>{item}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

export function ConversationsTab({ events }: { events: PatchyEvent[] }): ReactElement {
  const turns = events.filter((event) => event.kind === 'turn').reverse()

  if (turns.length === 0) {
    return <p className="p-8 text-center text-sm text-zinc-500">No conversations yet. Ask Patchy something on the Home tab.</p>
  }

  return (
    <ul className="flex flex-col gap-3">
      {turns.map((turn) => {
        const detail = (turn.detail ?? {}) as TurnDetail
        return (
          <li key={turn.id} className="flex gap-5 rounded-2xl border border-line bg-panel p-5">
            <div className="min-w-0 flex-1">
              <p className="font-medium text-white">{detail.question ?? turn.title}</p>
              {detail.error ? (
                <p className="mt-2 rounded-lg bg-rose-500/10 px-3 py-2 text-sm text-rose-300">{detail.error}</p>
              ) : (
                <>
                  {detail.steps && detail.steps.length > 0 && (
                    <ol className="mt-2 flex list-decimal flex-col gap-1 pl-5 text-sm text-zinc-300">
                      {detail.steps.map((step, stepIndex) => (
                        <li key={stepIndex}>{step.say}</li>
                      ))}
                    </ol>
                  )}
                  <p className="mt-2 text-sm leading-relaxed text-zinc-300">{detail.reply}</p>
                  {detail.actions && detail.actions.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {detail.actions.map((action, actionIndex) => (
                        <span key={actionIndex} className="rounded-full bg-blue-500/10 px-2.5 py-1 text-xs text-blue-300 ring-1 ring-blue-500/20">
                          {action.title}
                        </span>
                      ))}
                    </div>
                  )}
                  {detail.plans?.map((plan, planIndex) => <PlanView key={planIndex} plan={plan} />)}
                </>
              )}
              <p className="mt-3 text-xs text-zinc-500">
                {[
                  formatEventTime(turn.time),
                  detail.providerName,
                  detail.durationMs !== undefined ? `${(detail.durationMs / 1000).toFixed(1)}s` : undefined,
                  detail.screenshotThumbnail ? 'with screenshot' : undefined,
                  detail.steps && detail.steps.length > 0 ? `drew ${detail.steps.length} steps` : undefined,
                  detail.actions && detail.actions.length > 0 ? `${detail.actions.length} actions` : undefined
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
            {detail.screenshotThumbnail && (
              <img
                src={detail.screenshotThumbnail}
                alt="What Patchy saw"
                className="h-24 w-auto shrink-0 rounded-lg border border-line object-cover"
              />
            )}
          </li>
        )
      })}
    </ul>
  )
}
