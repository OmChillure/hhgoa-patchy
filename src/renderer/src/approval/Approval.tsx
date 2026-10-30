import { useEffect, useState, type ReactElement } from 'react'
import type { ActionType, ActionWorkflow, PatchyAction } from '../../../shared/actions'

const ACTION_ICONS: Record<ActionType, string> = {
  open_url: '🌐',
  web_search: '🔎',
  site_search: '🔎',
  show_plan: '🗒️',
  copy_text: '📋'
}

function actionDetail(action: PatchyAction): string | undefined {
  switch (action.type) {
    case 'open_url':
      return action.url
    case 'web_search':
    case 'site_search':
      return [action.site, action.query].filter(Boolean).join(' · ')
    case 'show_plan':
      return action.plan ? `${action.plan.sections.length} sections` : undefined
    case 'copy_text':
      return action.text ? `${action.text.slice(0, 80)}${action.text.length > 80 ? '…' : ''}` : undefined
  }
}

/** "Patchy wants to…" card: lists the workflow, runs it on Enter / Run, discards it on Esc / Cancel. */
export function Approval(): ReactElement | null {
  const [workflow, setWorkflow] = useState<ActionWorkflow | null>(null)
  const [isRunning, setIsRunning] = useState(false)

  useEffect(() => {
    void window.patchy.getPendingWorkflow().then(setWorkflow)
    return window.patchy.onPendingWorkflowChanged((nextWorkflow) => {
      setWorkflow(nextWorkflow)
      setIsRunning(false)
    })
  }, [])

  async function respond(approve: boolean): Promise<void> {
    if (!workflow || isRunning) return
    setIsRunning(approve)
    await window.patchy.respondToWorkflow(workflow.workflowId, approve)
  }

  useEffect(() => {
    const onKeyDown = (keyEvent: KeyboardEvent): void => {
      if (keyEvent.key === 'Enter') void respond(true)
      if (keyEvent.key === 'Escape') void respond(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  if (!workflow) return null

  return (
    <div className="flex h-full flex-col p-2">
      <div className="flex min-h-0 flex-1 flex-col rounded-2xl bg-[#0b0b0e]/95 p-4 shadow-[0_20px_60px_-10px_rgba(0,0,0,0.7),0_0_50px_-20px_rgba(59,130,246,0.5)] ring-1 ring-white/10 backdrop-blur-xl">
        <div className="flex items-center gap-2">
          <svg viewBox="0 0 24 24" className="size-5 shrink-0" aria-hidden="true">
            <path
              d="M4 2.5 L4 19.5 L8.6 15.2 L11.6 21.6 L14.6 20.2 L11.7 14 L18 13.6 Z"
              fill="#7c3aed"
              stroke="white"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </svg>
          <h1 className="shrink-0 text-sm font-medium whitespace-nowrap text-white">Patchy wants to</h1>
          <span className="ml-auto truncate text-xs text-zinc-500">“{workflow.request}”</span>
        </div>

        <ol className="mt-3 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
          {workflow.actions.map((action) => (
            <li key={action.id} className="flex gap-3 rounded-xl border border-white/[0.06] bg-white/[0.04] px-3 py-2">
              <span className="text-base leading-6">{ACTION_ICONS[action.type]}</span>
              <div className="min-w-0">
                <p className="text-sm font-medium text-zinc-100">{action.title}</p>
                {actionDetail(action) && <p className="truncate text-xs text-zinc-400">{actionDetail(action)}</p>}
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-3 flex items-center gap-2">
          <span className="min-w-0 text-xs leading-tight text-zinc-500">Opens in your browser. You finish any payment.</span>
          <button
            type="button"
            onClick={() => void respond(false)}
            disabled={isRunning}
            className="ml-auto shrink-0 cursor-pointer rounded-full border border-white/15 px-3.5 py-1.5 text-sm whitespace-nowrap text-zinc-300 hover:bg-white/5 hover:text-white disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void respond(true)}
            disabled={isRunning}
            className="shrink-0 cursor-pointer rounded-full bg-white px-4 py-1.5 text-sm font-medium whitespace-nowrap text-black hover:bg-zinc-200 disabled:cursor-wait disabled:opacity-60"
          >
            {isRunning ? 'Running…' : 'Run all'}
          </button>
        </div>
      </div>
    </div>
  )
}
