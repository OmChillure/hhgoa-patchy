import { useState, type FormEvent, type ReactElement } from 'react'
import { AuthLayout, Field, Notice, SubmitButton } from '../components/AuthLayout'
import { Link, useSearchParam } from '../lib/router'
import { useSession } from '../lib/session'
import { createDesktopHandoffClient, friendlyAuthError, supabase } from '../lib/supabase'

const MIN_PASSWORD_LENGTH = 6
// The desktop app makes this with 24 random bytes in base64url (see browser-sign-in.ts).
const validState = /^[A-Za-z0-9_-]{20,100}$/

type Phase = 'form' | 'check-email' | 'done'

/**
 * Signs in once for the desktop app on top of the website's own sign-in, then hands that separate session
 * to Patchy through a patchy:// link carrying the desktop's one-time `state`.
 */
async function sendSessionToDesktop(state: string, email: string, password: string): Promise<string | null> {
  const handoffClient = createDesktopHandoffClient()
  if (!handoffClient) return 'Supabase is not set up for this website.'

  const { data, error } = await handoffClient.auth.signInWithPassword({ email, password })
  if (error || !data.session) return friendlyAuthError(error?.message ?? 'Sign-in failed.')

  const tokens = new URLSearchParams({ access_token: data.session.access_token, refresh_token: data.session.refresh_token })
  window.location.href = `patchy://auth-callback?state=${encodeURIComponent(state)}#${tokens.toString()}`
  return null
}

/** Where "Sign in with browser" in the desktop app lands. */
export function Connect(): ReactElement {
  const { session, isLoading } = useSession()
  const state = useSearchParam('state') ?? ''
  const wantsSignUp = useSearchParam('mode') === 'sign-up'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isWorking, setIsWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [phase, setPhase] = useState<Phase>('form')

  if (!validState.test(state)) {
    return (
      <AuthLayout title="Open this from Patchy" subtitle="This page connects the Patchy desktop app to your account.">
        <p className="text-sm leading-relaxed text-zinc-300">
          In the desktop app, click <span className="text-white">Sign in with browser</span>. It brings you back here with everything it needs.
        </p>
      </AuthLayout>
    )
  }

  if (isLoading) return <AuthLayout title="Connect Patchy">{null}</AuthLayout>

  // Already signed in on the website: just confirm the password to give the desktop its own session.
  const signedInEmail = session?.user.email
  const formMode: 'confirm' | 'sign-in' | 'sign-up' = signedInEmail ? 'confirm' : wantsSignUp ? 'sign-up' : 'sign-in'

  async function submit(formEvent: FormEvent): Promise<void> {
    formEvent.preventDefault()
    if (!supabase || isWorking) return
    const accountEmail = (signedInEmail ?? email).trim()
    if (formMode === 'sign-up' && password.length < MIN_PASSWORD_LENGTH) {
      setError(`Use at least ${MIN_PASSWORD_LENGTH} characters for your password.`)
      return
    }

    setIsWorking(true)
    setError(null)
    try {
      if (formMode === 'sign-up') {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: accountEmail,
          password,
          // The confirmation link comes back here, still carrying the desktop's state.
          options: { emailRedirectTo: window.location.href }
        })
        if (signUpError) return setError(friendlyAuthError(signUpError.message))
        if (!data.session) return setPhase('check-email')
      } else if (formMode === 'sign-in') {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email: accountEmail, password })
        if (signInError) return setError(friendlyAuthError(signInError.message))
      }

      const handoffError = await sendSessionToDesktop(state, accountEmail, password)
      if (handoffError) setError(handoffError)
      else setPhase('done')
    } finally {
      setIsWorking(false)
      setPassword('')
    }
  }

  if (phase === 'check-email') {
    return (
      <AuthLayout title="Check your inbox" subtitle="Open the confirmation link we just sent. It brings you back here to finish connecting Patchy.">
        <Notice tone="info">Links from Patchy expire after 15 minutes. If it takes longer, click Sign in with browser in the app again.</Notice>
      </AuthLayout>
    )
  }

  if (phase === 'done') {
    return (
      <AuthLayout title="Patchy is signed in" subtitle="Your browser should have asked to open Patchy. You can close this tab.">
        <Notice tone="success">Everything you ask Patchy is now saved to your account.</Notice>
        <div className="mt-6 flex flex-wrap gap-2.5">
          <a href="patchy://open" className="rounded-full bg-white px-5 py-2.5 text-sm font-medium text-black hover:bg-zinc-200">
            Open Patchy
          </a>
          <Link to="/account" className="rounded-full border border-white/15 px-5 py-2.5 text-sm text-white hover:bg-white/5">
            Your account
          </Link>
        </div>
      </AuthLayout>
    )
  }

  const titles = {
    confirm: 'Connect Patchy',
    'sign-in': 'Sign in to Patchy',
    'sign-up': 'Create your account'
  }
  const subtitles = {
    confirm: (
      <>
        Enter your password to sign the desktop app in as <span className="text-white">{signedInEmail}</span>.
      </>
    ),
    'sign-in': 'Sign in here and the desktop app signs in with you.',
    'sign-up': 'One account for the website and the desktop app. Patchy signs in as soon as you are done.'
  }

  return (
    <AuthLayout
      title={titles[formMode]}
      subtitle={subtitles[formMode]}
      footer={
        formMode === 'confirm' ? (
          <button
            type="button"
            onClick={() => void supabase?.auth.signOut({ scope: 'local' })}
            className="cursor-pointer text-zinc-400 underline-offset-2 hover:text-white hover:underline"
          >
            Not you? Use another account
          </button>
        ) : (
          <Link
            to={`/connect?state=${encodeURIComponent(state)}${formMode === 'sign-in' ? '&mode=sign-up' : ''}`}
            className="font-medium text-white hover:underline"
          >
            {formMode === 'sign-in' ? 'New to Patchy? Create an account' : 'Already have an account? Sign in'}
          </Link>
        )
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        {formMode !== 'confirm' && (
          <Field label="Email" type="email" required autoFocus autoComplete="email" value={email} onChange={(changeEvent) => setEmail(changeEvent.target.value)} placeholder="you@example.com" />
        )}
        <Field
          label="Password"
          type="password"
          required
          autoFocus={formMode === 'confirm'}
          minLength={formMode === 'sign-up' ? MIN_PASSWORD_LENGTH : undefined}
          autoComplete={formMode === 'sign-up' ? 'new-password' : 'current-password'}
          value={password}
          onChange={(changeEvent) => setPassword(changeEvent.target.value)}
          placeholder={formMode === 'sign-up' ? `At least ${MIN_PASSWORD_LENGTH} characters` : ''}
          hint={
            formMode !== 'sign-up' ? (
              <Link to="/forgot-password" className="font-normal text-zinc-500 hover:text-white">
                Forgot?
              </Link>
            ) : undefined
          }
        />
        {error && <Notice tone="error">{error}</Notice>}
        <SubmitButton isWorking={isWorking}>
          {formMode === 'sign-up' ? 'Create account and connect' : formMode === 'confirm' ? 'Connect Patchy' : 'Sign in'}
        </SubmitButton>
      </form>
    </AuthLayout>
  )
}
