import { logInfo, logWarn } from '../events'
import { showDashboard } from '../windows'
import { getAccountState, suggestEmail } from './account'
import { completeBrowserSignIn, startBrowserSignIn } from './browser-sign-in'

const looksLikeEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * Handles patchy:// links from the website:
 *   patchy://open                                   bring Patchy forward
 *   patchy://sign-in?email=you@example.com          ("Open Patchy" on the website) sign in through the browser
 *   patchy://auth-callback?state=…#access_token=…   the website finished signing in (see browser-sign-in.ts)
 */
export function handlePatchyLink(rawLink: string): void {
  let link: URL
  try {
    link = new URL(rawLink)
  } catch {
    logWarn('Ignored a patchy:// link that could not be read')
    return
  }

  showDashboard()
  const route = link.hostname || link.pathname.replace(/^\/+/, '')

  if (route === 'auth-callback') {
    void completeBrowserSignIn(link)
    return
  }

  if (route === 'sign-in' && !getAccountState().signedIn) {
    const email = link.searchParams.get('email')?.trim().toLowerCase()
    if (email && looksLikeEmail.test(email)) suggestEmail(email)
    // The website is already signed in, so finishing there is one password away.
    void startBrowserSignIn('sign-in')
  }
  logInfo('Opened from the Patchy website')
}
