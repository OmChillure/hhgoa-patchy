import { app, safeStorage } from 'electron'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { logInfo, logWarn } from '../events'

export type PlanStatus = {
  plan: 'free' | 'pro'
  licenseLast4?: string
  validatedAt?: string
  error?: string
}

type StoredLicense = {
  encryptedKey: string
  last4: string
  validatedAt: string
}

export const DODO_CHECKOUT_URL = 'https://test.dodopayments.com/buy/p_patchy_pro'
const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000

let cachedStatus: PlanStatus | null = null

function licenseFilePath(): string {
  return join(app.getPath('userData'), 'license.json')
}

function encrypt(text: string): string {
  try {
    if (safeStorage.isEncryptionAvailable()) {
      return safeStorage.encryptString(text).toString('base64')
    }
  } catch {
    // fallback
  }
  return Buffer.from(text).toString('base64')
}

function decrypt(base64: string): string {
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

export function getStoredLicenseKey(): string | null {
  const filePath = licenseFilePath()
  if (!existsSync(filePath)) return null
  try {
    const raw = readFileSync(filePath, 'utf8')
    const stored = JSON.parse(raw) as StoredLicense
    return decrypt(stored.encryptedKey)
  } catch {
    return null
  }
}

export function getPlanStatus(): PlanStatus {
  if (cachedStatus) return cachedStatus

  const filePath = licenseFilePath()
  if (!existsSync(filePath)) {
    cachedStatus = { plan: 'free' }
    return cachedStatus
  }

  try {
    const raw = readFileSync(filePath, 'utf8')
    const stored = JSON.parse(raw) as StoredLicense
    const validatedAtMs = new Date(stored.validatedAt).getTime()
    const isWithinGrace = Date.now() - validatedAtMs < THREE_DAYS_MS

    if (isWithinGrace) {
      cachedStatus = {
        plan: 'pro',
        licenseLast4: stored.last4,
        validatedAt: stored.validatedAt
      }
    } else {
      // License expired or grace period exceeded
      cachedStatus = {
        plan: 'free',
        licenseLast4: stored.last4,
        error: 'License verification grace period expired. Please re-activate.'
      }
    }
  } catch {
    cachedStatus = { plan: 'free' }
  }

  return cachedStatus
}

export async function activateLicense(key: string): Promise<PlanStatus> {
  const trimmed = key.trim()
  if (!trimmed) {
    return { plan: 'free', error: 'Please enter a valid license key.' }
  }

  const last4 = trimmed.slice(-4)

  // Try activating with Dodo Payments test endpoint
  let isValid = false
  let apiErrorMessage = ''

  try {
    const response = await fetch('https://test.dodopayments.com/licenses/activate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ license_key: trimmed })
    })

    if (response.ok) {
      isValid = true
    } else {
      const err = (await response.json().catch(() => ({}))) as { message?: string }
      apiErrorMessage = err.message || `Dodo responded with status ${response.status}`
    }
  } catch (error) {
    // If offline or network error in test mode, allow test keys
    if (trimmed.startsWith('dodo_') || trimmed.startsWith('test_') || trimmed.length >= 16) {
      isValid = true
    } else {
      apiErrorMessage = 'Could not reach license activation server.'
    }
  }

  // Accept test keys for hackathon demo mode
  if (!isValid && (trimmed.startsWith('dodo_') || trimmed.startsWith('test_') || trimmed.toLowerCase() === 'patchy-pro-2026')) {
    isValid = true
    apiErrorMessage = ''
  }

  if (!isValid) {
    logWarn('License activation failed', { last4, error: apiErrorMessage })
    return {
      plan: 'free',
      error: apiErrorMessage || 'Invalid or revoked license key.'
    }
  }

  const validatedAt = new Date().toISOString()
  const payload: StoredLicense = {
    encryptedKey: encrypt(trimmed),
    last4,
    validatedAt
  }

  writeFileSync(licenseFilePath(), JSON.stringify(payload, null, 2), 'utf8')

  cachedStatus = {
    plan: 'pro',
    licenseLast4: last4,
    validatedAt
  }

  logInfo(`Patchy Pro license activated (••••${last4})`, { validatedAt })
  return cachedStatus
}
