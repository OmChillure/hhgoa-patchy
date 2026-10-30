import { createClient, type SupabaseClient } from '@supabase/supabase-js'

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

const supabaseUrl = sanitizeUrl(import.meta.env.VITE_SUPABASE_URL ?? '')
// Newer Supabase projects call this the "publishable key"; older ones the "anon key". Either works.
const supabaseAnonKey = sanitizeKey(
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY || ''
)

export const isSupabaseConfigured = supabaseUrl !== '' && supabaseAnonKey !== ''

/** Null until the project URL and publishable key are in the repo's .env (that key is public by design). */
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    })
  : null

/** Shown on auth pages so a missing .env is obvious instead of a silent failure. */
export const notConfiguredMessage =
  'Supabase is not set up yet: add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to the .env file in the repo root, then restart the dev server.'

export function friendlyAuthError(message: string): string {
  if (/invalid login credentials/i.test(message)) return 'Wrong email or password.'
  if (/email not confirmed/i.test(message)) return 'Confirm your email first: open the link we sent you.'
  if (/already registered/i.test(message)) return 'There is already an account with this email. Sign in instead.'
  if (/failed to fetch|network/i.test(message)) return "Couldn't reach the server. Check your connection and try again."
  return message
}

/**
 * A second, throwaway client used only to sign in on behalf of the desktop app. It keeps nothing in this
 * browser, so the desktop gets its own session instead of sharing (and fighting over) the website's.
 */
export function createDesktopHandoffClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'patchy-desktop-handoff' }
  })
}
