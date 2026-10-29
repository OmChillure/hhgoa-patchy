import { randomUUID } from 'node:crypto'
import type { ActionRunResult, ActionWorkflow, PatchyAction } from '../shared/actions'
import { urlForAction, runAction } from './actions/run-action'
import { hideApprovalCard, showApprovalCard } from './approval-card'
import { setBuddyState } from './buddy'
import { logInfo, recordEvent } from './events'
import type { ReplyAction } from './reply-schema'
import { navigateDashboard } from './windows'

/** Short pause between opening tabs so the browser keeps them in order. */
const DELAY_BETWEEN_ACTIONS_MS = 350

let pendingWorkflow: ActionWorkflow | null = null

function recordActionEvent(
  workflow: ActionWorkflow,
  action: PatchyAction,
  status: 'proposed' | 'approved' | 'done' | 'failed' | 'rejected',
  extra: Record<string, unknown> = {}
): void {
  recordEvent({
    kind: 'action',
    level: status === 'failed' ? 'error' : 'info',
    title: action.title,
    status,
    // The same actionId appears once per status change; the Actions tab shows the latest one.
    detail: { workflowId: workflow.workflowId, request: workflow.request, actionId: action.id, ...action, url: urlForAction(action) ?? undefined, ...extra }
  })
}

export function getPendingWorkflow(): ActionWorkflow | null {
  return pendingWorkflow
}

/** Shows the approval card for what the model wants to do. Nothing runs until the user approves. */
export function proposeWorkflow(request: string, replyActions: ReplyAction[]): void {
  if (pendingWorkflow) void respondToWorkflow(pendingWorkflow.workflowId, false, { quiet: true })

  const workflow: ActionWorkflow = {
    workflowId: randomUUID(),
    request,
    actions: replyActions.map((action) => ({ ...action, id: randomUUID() }))
  }
  pendingWorkflow = workflow
  for (const action of workflow.actions) recordActionEvent(workflow, action, 'proposed')
  showApprovalCard(workflow)
}

function summarize(results: ActionRunResult[]): string {
  const succeeded = results.filter((result) => result.ok)
  const failed = results.length - succeeded.length
  const messages = succeeded.map((result) => result.message)
  const head = messages.length <= 3 ? messages.join(', ') : `${messages.slice(0, 2).join(', ')} and ${messages.length - 2} more`
  if (failed === 0) return `Done: ${head}.`
  if (succeeded.length === 0) return "Sorry, I couldn't do that. The details are in the Actions tab."
  return `Done: ${head}. ${failed} didn't work, see the Actions tab.`
}

/**
 * Approve: runs every action in order in the user's own browser / clipboard and says what happened.
 * Reject: records that and does nothing.
 */
export async function respondToWorkflow(
  workflowId: string,
  approve: boolean,
  options: { quiet?: boolean } = {}
): Promise<ActionRunResult[]> {
  const workflow = pendingWorkflow
  if (!workflow || workflow.workflowId !== workflowId) return []
  pendingWorkflow = null
  hideApprovalCard()

  if (!approve) {
    for (const action of workflow.actions) recordActionEvent(workflow, action, 'rejected')
    if (!options.quiet) setBuddyState('speaking', "Okay, I won't do that.")
    return []
  }

  logInfo(`Running ${workflow.actions.length} approved action(s)`, { workflowId })
  setBuddyState('thinking')
  const results: ActionRunResult[] = []
  for (const action of workflow.actions) {
    recordActionEvent(workflow, action, 'approved')
    const result = await runAction(action, () => navigateDashboard('conversations'))
    recordActionEvent(workflow, action, result.ok ? 'done' : 'failed', { message: result.message })
    results.push(result)
    await new Promise((resolve) => setTimeout(resolve, DELAY_BETWEEN_ACTIONS_MS))
  }

  setBuddyState('speaking', summarize(results))
  return results
}

/** Used by the stop hotkey: discards a workflow that's waiting for approval. */
export function cancelPendingWorkflow(): void {
  if (pendingWorkflow) void respondToWorkflow(pendingWorkflow.workflowId, false, { quiet: true })
}
