/** The Patchy account (Supabase email login) as the dashboard sees it. Never contains tokens. */
export type AccountState = {
  /** False when VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY are missing: Patchy then runs without accounts. */
  configured: boolean
  signedIn: boolean
  email?: string
  userId?: string
  /** Email handed over by the website's "Open Patchy" link, to pre-fill the sign-in form. */
  suggestedEmail?: string
  /** True while Patchy waits for the user to finish signing in on the website. */
  browserSignInPending: boolean
  /** Website for signing up, confirming email and seeing past requests. */
  siteUrl: string
}

/** Which form the website opens with when the desktop app sends the user there. */
export type BrowserSignInMode = 'sign-in' | 'sign-up'

export type AccountResult =
  | { ok: true; state: AccountState; message?: string }
  | { ok: false; error: string }
