import { shell } from 'electron'
import { randomBytes, timingSafeEqual } from 'node:crypto'
import type { AccountResult, BrowserSignInMode } from '../../shared/account'
import { logInfo, logWarn } from '../events'
import { showDashboard } from '../windows'
import { broadcastAccountState, getAccountState } from './account'
import { getSupabase, patchySiteUrl } from './supabase-client'

/**
 * Sign in on the website, land signed in here:
 *   1. Patchy makes a one-time `state` and opens <site>/connect?state=… in the browser.
 *   2. The website signs the user in, then signs in a second, separate time for the desktop and opens
 *      patchy://auth-callback?state=…#access_token=…&refresh_token=… with that second session.
 *   3. Patchy accepts it only if `state` is the one it just made, so a link from any other page can't
 *      sign Patchy into someone else's account.
 * Separate sessions matter: two apps sharing one Supabase session sign each other out when tokens rotate.
 */

const SIGN_IN_WINDOW_MS = 15 * 60 * 1000

let pending: { state: string; expiresAt: number } | null = null

export function isBrowserSignInPending(): boolean {
  return pending !== null && pending.expiresAt > Date.now()
}

export async function startBrowserSignIn(mode: BrowserSignInMode): Promise<void> {
  pending = { state: randomBytes(24).toString('base64url'), expiresAt: Date.now() + SIGN_IN_WINDOW_MS }
  const page = new URL('/connect', `${patchySiteUrl}/`)
  page.searchParams.set('state', pending.state)
  if (mode === 'sign-up') page.searchParams.set('mode', 'sign-up')

  await shell.openExternal(page.toString())
  logInfo(`Opened the website to ${mode === 'sign-up' ? 'create an account' : 'sign in'}`)
  broadcastAccountState()
}

export function cancelBrowserSignIn(): void {
  pending = null
  broadcastAccountState()
}

function isExpectedState(receivedState: string): boolean {
  if (!pending || pending.expiresAt <= Date.now()) return false
  const expected = Buffer.from(pending.state)
  const received = Buffer.from(receivedState)
  return expected.length === received.length && timingSafeEqual(expected, received)
}

/** Handles patchy://auth-callback from the website's /connect page. */
export async function completeBrowserSignIn(link: URL): Promise<AccountResult> {
  const supabase = getSupabase()
  if (!supabase) return { ok: false, error: 'Accounts are not set up in this build of Patchy.' }

  const tokens = new URLSearchParams(link.hash.slice(1))
  const accessToken = tokens.get('access_token') ?? ''
  const refreshToken = tokens.get('refresh_token') ?? ''

  if (!isExpectedState(link.searchParams.get('state') ?? '')) {
    logWarn("Ignored a sign-in link Patchy didn't ask for (or it expired). Click \"Sign in with browser\" again.")
    return { ok: false, error: 'This sign-in link was not requested by Patchy, or it expired.' }
  }
  pending = null

  if (!accessToken || !refreshToken || accessToken.length > 8192 || refreshToken.length > 1024) {
    broadcastAccountState()
    return { ok: false, error: 'The sign-in link was incomplete.' }
  }

  const { error } = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken })
  if (error) {
    logWarn('Signing in from the website failed', { error: error.message })
    broadcastAccountState()
    return { ok: false, error: error.message }
  }

  // Swap the tokens that travelled through the link for fresh ones only this app has.
  const { error: refreshError } = await supabase.auth.refreshSession()
  if (refreshError) logWarn('Signed in, but could not refresh the new session yet', { error: refreshError.message })

  showDashboard()
  broadcastAccountState()
  return { ok: true, state: getAccountState() }
}
