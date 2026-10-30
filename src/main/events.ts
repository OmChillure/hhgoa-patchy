import { app, BrowserWindow } from 'electron'
import { randomUUID } from 'node:crypto'
import { appendFile, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { NewPatchyEvent, PatchyEvent } from '../shared/events'
import { IPC_CHANNELS } from '../shared/patchy-api'

const MAX_EVENTS_IN_MEMORY = 2000

let recentEvents: PatchyEvent[] = []
let eventsFilePath = ''
// Writes are chained so lines land in the file in the same order events were recorded.
let pendingFileWrite: Promise<void> = Promise.resolve()
const recordedListeners: ((event: PatchyEvent) => void)[] = []

/** Loads recent history from events.jsonl so the dashboard shows past sessions too. */
export async function initEventLog(): Promise<void> {
  eventsFilePath = join(app.getPath('userData'), 'events.jsonl')

  let fileContents = ''
  try {
    fileContents = await readFile(eventsFilePath, 'utf8')
  } catch {
    return // first run, no history yet
  }

  const allLines = fileContents.split('\n').filter((line) => line.trim() !== '')
  const keptLines = allLines.slice(-MAX_EVENTS_IN_MEMORY)
  recentEvents = keptLines.flatMap((line) => {
    try {
      return [JSON.parse(line) as PatchyEvent]
    } catch {
      return [] // skip a line cut short by a crash
    }
  })

  // Keep the file from growing forever: rewrite it once it's well past the in-memory limit.
  if (allLines.length > MAX_EVENTS_IN_MEMORY * 2) {
    await writeFile(eventsFilePath, keptLines.join('\n') + '\n', 'utf8')
  }
}

export function recordEvent(newEvent: NewPatchyEvent): PatchyEvent {
  const event: PatchyEvent = { id: randomUUID(), time: new Date().toISOString(), ...newEvent }

  recentEvents.push(event)
  if (recentEvents.length > MAX_EVENTS_IN_MEMORY) recentEvents.shift()

  if (eventsFilePath) {
    const line = JSON.stringify(event) + '\n'
    pendingFileWrite = pendingFileWrite
      .then(() => appendFile(eventsFilePath, line, 'utf8'))
      .catch((error) => console.error('[patchy] could not write events.jsonl', error))
  }

  console.log(`[patchy] ${event.level.toUpperCase()} ${event.kind}: ${event.title}`)

  for (const window of BrowserWindow.getAllWindows()) {
    if (!window.isDestroyed()) window.webContents.send(IPC_CHANNELS.newEvent, event)
  }

  for (const listener of recordedListeners) listener(event)

  return event
}

export function logInfo(title: string, detail?: unknown): PatchyEvent {
  return recordEvent({ kind: 'log', level: 'info', title, detail })
}

export function logWarn(title: string, detail?: unknown): PatchyEvent {
  return recordEvent({ kind: 'log', level: 'warn', title, detail })
}

export function logError(title: string, detail?: unknown): PatchyEvent {
  return recordEvent({ kind: 'log', level: 'error', title, detail })
}

export function listEvents(): PatchyEvent[] {
  return [...recentEvents]
}

/** Lets other modules (e.g. the account sync) see every event as it's recorded. */
export function onEventRecorded(listener: (event: PatchyEvent) => void): void {
  recordedListeners.push(listener)
}
