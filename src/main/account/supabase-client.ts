import { createClient, type SupportedStorage, type SupabaseClient } from '@supabase/supabase-js'
import { app, safeStorage } from 'electron'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { logWarn } from '../events'

function sanitizeUrl(raw: string): string {
  if (!raw) return ''
  const trimmed = raw.trim()
  const match = trimmed.match(/https?:\/\/[^\s"'()]+/i)
  if (match) {
    return match[0].replace(/\/+$/, '')
  }
  return trimmed.replace(/\/+$/, '')
}

function sanitizeKey(raw: string): string {
  if (!raw) return ''
  const token = raw.trim().replace(/^["']|["']$/g, '').split(/\s+/)[0]
  return token || ''
}

// Values from .env are baked in at build time; the process env lets a packaged build be pointed elsewhere.
const rawSupabaseUrl = import.meta.env.VITE_SUPABASE_URL || process.env.VITE_SUPABASE_URL || ''
const supabaseUrl = sanitizeUrl(rawSupabaseUrl)

// Newer Supabase projects call this the "publishable key"; older ones the "anon key". Either works.
const rawSupabaseAnonKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  ''
const supabaseAnonKey = sanitizeKey(rawSupabaseAnonKey)

export const patchySiteUrl = sanitizeUrl(
  import.meta.env.VITE_PATCHY_SITE_URL ||
  process.env.VITE_PATCHY_SITE_URL ||
  'https://patchyai.mikolabs.xyz'
)

let client: SupabaseClient | null = null
let warnedAboutPlainTextStorage = false

function authFilePath(): string {
  return join(app.getPath('userData'), 'account.bin')
}

function readAuthFile(): Record<string, string> {
  try {
    const raw = readFileSync(authFilePath())
    const text = safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(raw) : raw.toString('utf8')
    return JSON.parse(text) as Record<string, string>
  } catch {
    return {} // signed out, first run, or the OS keyring changed
  }
}

function writeAuthFile(values: Record<string, string>): void {
  const text = JSON.stringify(values)
  if (safeStorage.isEncryptionAvailable()) {
    writeFileSync(authFilePath(), safeStorage.encryptString(text))
    return
  }
  // Linux without a keyring (no gnome-keyring / kwallet): keep working, but say so once.
  if (!warnedAboutPlainTextStorage) {
    warnedAboutPlainTextStorage = true
    logWarn('No OS keyring found: your Patchy sign-in is stored unencrypted in the Patchy data folder')
  }
  writeFileSync(authFilePath(), text, { encoding: 'utf8', mode: 0o600 })
}

/** Supabase keeps the session here: one small file in userData, encrypted with the OS keyring when possible. */
const sessionStorage: SupportedStorage = {
  getItem: (key) => readAuthFile()[key] ?? null,
  setItem: (key, value) => writeAuthFile({ ...readAuthFile(), [key]: value }),
  removeItem: (key) => {
    const values = readAuthFile()
    delete values[key]
    writeAuthFile(values)
  }
}

export function isSupabaseConfigured(): boolean {
  return supabaseUrl !== '' && supabaseAnonKey !== ''
}

/** The one Supabase client, living only in main. Null when .env has no Supabase project. */
export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null
  if (!client) {
    client = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        storage: sessionStorage,
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false
      }
    })
  }
  return client
}
