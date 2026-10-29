import { app, safeStorage } from 'electron'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { PatchySettings } from '../shared/providers'

const defaultSettings: PatchySettings = {
  activeProviderId: null,
  voiceProvider: 'off',
  voiceEnabled: false,
  buddySize: 'M',
  buddyColor: 'violet',
  homeCity: 'Pune',
  showBuddyOnStart: true,
  onboardingDone: false
}

let currentSettings: PatchySettings | null = null

function settingsFilePath(): string {
  return join(app.getPath('userData'), 'settings.json')
}

function secretsFilePath(): string {
  return join(app.getPath('userData'), 'secrets.json')
}

function encryptSecret(text: string): string {
  try {
    if (safeStorage.isEncryptionAvailable()) {
      return safeStorage.encryptString(text).toString('base64')
    }
  } catch {
    // fallback
  }
  return Buffer.from(text).toString('base64')
}

function decryptSecret(base64: string): string {
  const buf = Buffer.from(base64, 'base64')
  try {
    if (safeStorage.isEncryptionAvailable()) {
      return safeStorage.decryptString(buf)
    }
  } catch {
    // fallback
  }
  return buf.toString('utf8')
}

type StoredSecrets = Record<string, string>

function loadSecrets(): StoredSecrets {
  try {
    const file = secretsFilePath()
    if (existsSync(file)) {
      return JSON.parse(readFileSync(file, 'utf8')) as StoredSecrets
    }
  } catch {
    // ignore
  }
  return {}
}

export function getSecret(name: 'wispr' | 'elevenlabs'): string | undefined {
  const envVar = name === 'wispr' ? process.env.WISPR_API_KEY : process.env.ELEVENLABS_API_KEY
  if (envVar && envVar.trim()) return envVar.trim()

  const secrets = loadSecrets()
  const enc = secrets[name]
  if (enc) {
    try {
      return decryptSecret(enc)
    } catch {
      return undefined
    }
  }
  return undefined
}

export function setSecret(name: 'wispr' | 'elevenlabs', value: string): { isSet: boolean } {
  const trimmed = value.trim()
  const secrets = loadSecrets()
  if (!trimmed) {
    delete secrets[name]
  } else {
    secrets[name] = encryptSecret(trimmed)
  }
  writeFileSync(secretsFilePath(), JSON.stringify(secrets, null, 2), 'utf8')
  return { isSet: !!trimmed }
}

export function getSettings(): PatchySettings {
  if (!currentSettings) {
    try {
      currentSettings = { ...defaultSettings, ...JSON.parse(readFileSync(settingsFilePath(), 'utf8')) }
    } catch {
      currentSettings = { ...defaultSettings } // first run or unreadable file
    }
  }

  return {
    ...currentSettings!,
    wisprConfigured: !!getSecret('wispr'),
    elevenlabsConfigured: !!getSecret('elevenlabs')
  }
}

export function updateSettings(changes: Partial<PatchySettings>): PatchySettings {
  // Strip virtual fields if passed in
  const { wisprConfigured, elevenlabsConfigured, ...realChanges } = changes
  currentSettings = { ...getSettings(), ...realChanges }
  writeFileSync(settingsFilePath(), JSON.stringify(currentSettings, null, 2), 'utf8')
  return getSettings()
}
