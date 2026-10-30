import type { PatchyEvent } from '../../shared/events'
import { logWarn, onEventRecorded } from '../events'
import { getSignedInUserId } from './account'
import { getSupabase } from './supabase-client'

/** Supabase table holding every question and action, one row per event (see supabase/schema.sql). */
const REQUESTS_TABLE = 'patchy_requests'
const MAX_WAITING_ROWS = 200

type RequestRow = {
  id: string
  user_id: string
  created_at: string
  kind: PatchyEvent['kind']
  level: PatchyEvent['level']
  status: PatchyEvent['status'] | null
  title: string
  detail: unknown
}

// Rows that couldn't be sent yet (offline, server hiccup); retried with the next request.
let waitingRows: RequestRow[] = []
let isSending = false

/** Screenshots never leave the computer: thumbnails stay in the local log only. */
function withoutScreenshots(detail: unknown): unknown {
  if (!detail || typeof detail !== 'object' || Array.isArray(detail)) return detail ?? null
  const { screenshotThumbnail: _thumbnail, screenshotPath: _path, ...rest } = detail as Record<string, unknown>
  return rest
}

async function sendWaitingRows(): Promise<void> {
  const supabase = getSupabase()
  if (!supabase || isSending) return
  // Rows left over from an account that has since signed out would be refused by the table's policy.
  waitingRows = waitingRows.filter((row) => row.user_id === getSignedInUserId())
  if (waitingRows.length === 0) return

  isSending = true
  const batch = waitingRows
  waitingRows = []
  try {
    const { error } = await supabase.from(REQUESTS_TABLE).insert(batch)
    if (error) throw new Error(error.message)
  } catch (error) {
    waitingRows = [...batch, ...waitingRows].slice(-MAX_WAITING_ROWS)
    logWarn(`Couldn't save ${batch.length} request(s) to your Patchy account yet; will retry`, { error: String(error) })
  } finally {
    isSending = false
  }
}

/** Saves every turn and action under the signed-in account. Plain log lines stay on this computer. */
export function startRequestSync(): void {
  onEventRecorded((event) => {
    if (event.kind !== 'turn' && event.kind !== 'action') return
    const userId = getSignedInUserId()
    if (!userId) return

    waitingRows.push({
      id: event.id,
      user_id: userId,
      created_at: event.time,
      kind: event.kind,
      level: event.level,
      status: event.status ?? null,
      title: event.title,
      detail: withoutScreenshots(event.detail)
    })
    void sendWaitingRows()
  })
}
