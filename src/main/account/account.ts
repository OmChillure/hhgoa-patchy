import { BrowserWindow } from 'electron'
import type { Session } from '@supabase/supabase-js'
import type { AccountResult, AccountState } from '../../shared/account'
import { IPC_CHANNELS } from '../../shared/patchy-api'
import { logInfo, logWarn } from '../events'
import { isBrowserSignInPending } from './browser-sign-in'
import { getSupabase, isSupabaseConfigured, patchySiteUrl } from './supabase-client'

let currentSession: Session | null = null
let suggestedEmail: string | undefined

export function getAccountState(): AccountState {
  const user = currentSession?.user
  return {
    configured: isSupabaseConfigured(),
    signedIn: Boolean(user),
    email: user?.email,
    userId: user?.id,
    suggestedEmail,
    browserSignInPending: isBrowserSignInPending(),
    siteUrl: patchySiteUrl
  }
}

/** The signed-in user's id, used to tag every request. Undefined when signed out or accounts are off. */
export function getSignedInUserId(): string | undefined {
  return currentSession?.user.id
}

/**
 * Every question goes through this: with accounts on, Patchy only answers for a signed-in user so
 * all requests belong to that account. Without a Supabase project in .env, Patchy works as before.
 */
export function isAllowedToAsk(): boolean {
  return !isSupabaseConfigured() || currentSession !== null
}

/** Pre-fills the sign-in form, e.g. after "Open Patchy" on the website. */
export function suggestEmail(email: string): void {
  suggestedEmail = email
  broadcastAccountState()
}

export function broadcastAccountState(): void {
  const state = getAccountState()
  for (const window of BrowserWindow.getAllWindows()) {
    if (!window.isDestroyed()) window.webContents.send(IPC_CHANNELS.accountChanged, state)
  }
}

/** Restores the saved session (refreshing it if needed) and follows sign-in changes from then on. */
export async function initAccount(): Promise<void> {
  const supabase = getSupabase()
  if (!supabase) {
    logWarn('Accounts are off: add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env to require sign-in')
    return
  }

  // Supabase runs this callback inside its auth lock, so it must not call other auth methods.
  supabase.auth.onAuthStateChange((authEvent, session) => {
    const previousUserId = currentSession?.user.id
    currentSession = session
    if (authEvent === 'SIGNED_IN' && session && session.user.id !== previousUserId) {
      logInfo(`Signed in as ${session.user.email ?? 'unknown email'}`)
    }
    if (authEvent === 'SIGNED_OUT') logInfo('Signed out of Patchy')
    broadcastAccountState()
  })

  const { data, error } = await supabase.auth.getSession()
  if (error) logWarn('Could not restore your Patchy sign-in', { error: error.message })
  currentSession = data.session
  broadcastAccountState()
}

function describeAuthError(message: string): string {
  if (/invalid login credentials/i.test(message)) return 'Wrong email or password.'
  if (/email not confirmed/i.test(message)) return 'Confirm your email first: open the link we sent you, then sign in.'
  if (/fetch failed|network/i.test(message)) return "Couldn't reach the Patchy account server. Check your internet connection."
  return message
}

function cleanEmail(email: unknown): string {
  return String(email ?? '').trim().toLowerCase()
}

export async function signIn(email: unknown, password: unknown): Promise<AccountResult> {
  const supabase = getSupabase()
  if (!supabase) return { ok: false, error: 'Accounts are not set up in this build of Patchy.' }

  const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail(email), password: String(password ?? '') })
  if (error) return { ok: false, error: describeAuthError(error.message) }
  return { ok: true, state: getAccountState() }
}

export async function signUp(email: unknown, password: unknown): Promise<AccountResult> {
  const supabase = getSupabase()
  if (!supabase) return { ok: false, error: 'Accounts are not set up in this build of Patchy.' }

  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail(email),
    password: String(password ?? ''),
    // The confirmation link opens the website, which signs the user in there too.
    options: { emailRedirectTo: `${patchySiteUrl}/account` }
  })
  if (error) return { ok: false, error: describeAuthError(error.message) }

  logInfo(`Created a Patchy account for ${cleanEmail(email)}`)
  // With email confirmation on (Supabase's default) there is no session until the link is clicked.
  if (!data.session) {
    return { ok: true, state: getAccountState(), message: 'Check your email and open the confirmation link, then sign in here.' }
  }
  return { ok: true, state: getAccountState() }
}

export async function signOut(): Promise<void> {
  const supabase = getSupabase()
  if (!supabase) return
  const { error } = await supabase.auth.signOut({ scope: 'local' })
  if (error) logWarn('Sign-out did not reach the server; signed out on this computer', { error: error.message })
  currentSession = null
  broadcastAccountState()
}
