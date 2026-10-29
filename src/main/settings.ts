import { app } from 'electron'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { PatchySettings } from '../shared/providers'

const defaultSettings: PatchySettings = {
  activeProviderId: null
}

let currentSettings: PatchySettings | null = null

function settingsFilePath(): string {
  return join(app.getPath('userData'), 'settings.json')
}

export function getSettings(): PatchySettings {
  if (!currentSettings) {
    try {
      currentSettings = { ...defaultSettings, ...JSON.parse(readFileSync(settingsFilePath(), 'utf8')) }
    } catch {
      currentSettings = { ...defaultSettings } // first run or unreadable file
    }
  }
  return currentSettings!
}

export function updateSettings(changes: Partial<PatchySettings>): PatchySettings {
  currentSettings = { ...getSettings(), ...changes }
  writeFileSync(settingsFilePath(), JSON.stringify(currentSettings, null, 2), 'utf8')
  return currentSettings
}
