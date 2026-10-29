export type PatchyEventKind = 'log' | 'turn' | 'action'

export type PatchyEventLevel = 'debug' | 'info' | 'warn' | 'error'

export type PatchyActionStatus = 'proposed' | 'approved' | 'done' | 'failed' | 'rejected'

export type PatchyEvent = {
  id: string
  time: string
  kind: PatchyEventKind
  level: PatchyEventLevel
  title: string
  detail?: unknown
  status?: PatchyActionStatus
}

export type NewPatchyEvent = Omit<PatchyEvent, 'id' | 'time'>
