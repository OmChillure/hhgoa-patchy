import { useEffect, useState, type FormEvent, type ReactElement, type ReactNode } from 'react'
import type { AccountState } from '../../../shared/account'

type Mode = 'sign-in' | 'sign-up'

const MIN_PASSWORD_LENGTH = 6 // Supabase's default minimum

function Shell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }): ReactElement {
  return (
    <div className="flex h-full items-center justify-center bg-gradient-to-br from-violet-50 via-white to-white px-6">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <span className="relative mb-4 flex size-11 items-center justify-center rounded-full bg-violet-600 shadow-lg shadow-violet-200">
            <span className="absolute right-2.5 top-2.5 size-3 rounded-full bg-white" />
          </span>
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1.5 text-sm text-zinc-500">{subtitle}</p>
        </div>
        {children}
      </div>
    </div>
  )
}

/** Shown while the website does the signing in; main switches to the dashboard when it's done. */
function WaitingForBrowser(): ReactElement {
  return (
    <Shell title="Finish in your browser" subtitle="Sign in on the Patchy website. This window signs in by itself as soon as you're done.">
      <div className="flex flex-col items-center gap-5 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <span className="size-8 animate-spin rounded-full border-[3px] border-violet-100 border-t-violet-600" />
        <p className="text-center text-sm text-zinc-500">Waiting for the website…</p>
        <div className="flex w-full gap-2">
          <button
            type="button"
            onClick={() => void window.patchy.startBrowserSignIn('sign-in')}
            className="flex-1 cursor-pointer rounded-xl border border-zinc-200 px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-50"
          >
            Open the page again
          </button>
          <button
            type="button"
            onClick={() => void window.patchy.cancelBrowserSignIn()}
            className="flex-1 cursor-pointer rounded-xl border border-zinc-200 px-3 py-2 text-sm text-zinc-500 hover:bg-zinc-50"
          >
            Cancel
          </button>
        </div>
      </div>
      <p className="mt-5 text-center text-xs text-zinc-400">
        Browser didn't come back to Patchy? Start Patchy once so it can register patchy:// links, then try again.
      </p>
    </Shell>
  )
}

/** Fallback: sign in without leaving the app (e.g. when patchy:// links can't reach this copy). */
function EmailPasswordForm({ account, onBack }: { account: AccountState; onBack: () => void }): ReactElement {
  const [mode, setMode] = useState<Mode>('sign-in')
  const [email, setEmail] = useState(account.suggestedEmail ?? '')
  const [password, setPassword] = useState('')
  const [isWorking, setIsWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (account.suggestedEmail) setEmail(account.suggestedEmail)
  }, [account.suggestedEmail])

  async function submit(formEvent: FormEvent): Promise<void> {
    formEvent.preventDefault()
    if (isWorking) return
    if (mode === 'sign-up' && password.length < MIN_PASSWORD_LENGTH) {
      setError(`Use at least ${MIN_PASSWORD_LENGTH} characters for your password.`)
      return
    }

    setIsWorking(true)
    setError(null)
    setNotice(null)
    try {
      const result = mode === 'sign-in' ? await window.patchy.signIn(email, password) : await window.patchy.signUp(email, password)
      if (!result.ok) {
        setError(result.error)
      } else if (result.message) {
        // Email confirmation pending: come back here and sign in after clicking the link.
        setNotice(result.message)
        setMode('sign-in')
        setPassword('')
      }
    } finally {
      setIsWorking(false)
    }
  }

  const inputClass =
    'w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm outline-none transition-shadow placeholder:text-zinc-400 focus:border-violet-400 focus:ring-4 focus:ring-violet-100'

  return (
    <Shell
      title={mode === 'sign-in' ? 'Sign in here' : 'Create an account here'}
      subtitle="Same account as the Patchy website."
    >
      <form onSubmit={submit} className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-zinc-600">Email</span>
          <input type="email" required autoFocus autoComplete="email" value={email} onChange={(changeEvent) => setEmail(changeEvent.target.value)} placeholder="you@example.com" className={inputClass} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-zinc-600">Password</span>
          <input
            type="password"
            required
            autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
            value={password}
            onChange={(changeEvent) => setPassword(changeEvent.target.value)}
            placeholder={mode === 'sign-up' ? `At least ${MIN_PASSWORD_LENGTH} characters` : ''}
            className={inputClass}
          />
        </label>

        {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
        {notice && <p className="rounded-lg bg-violet-50 px-3 py-2 text-sm text-violet-800">{notice}</p>}

        <button
          type="submit"
          disabled={isWorking}
          className="mt-1 cursor-pointer rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-violet-700 disabled:cursor-wait disabled:opacity-60"
        >
          {isWorking ? 'One moment…' : mode === 'sign-in' ? 'Sign in' : 'Create account'}
        </button>
      </form>

      <div className="mt-5 flex flex-col items-center gap-2 text-sm">
        <button
          type="button"
          onClick={() => setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in')}
          className="cursor-pointer font-medium text-violet-700 hover:underline"
        >
          {mode === 'sign-in' ? 'New to Patchy? Create an account' : 'Already have an account? Sign in'}
        </button>
        <button type="button" onClick={onBack} className="cursor-pointer text-xs text-zinc-400 hover:text-zinc-600 hover:underline">
          ← Back to signing in with the browser
        </button>
      </div>
    </Shell>
  )
}

export function SignInScreen({ account }: { account: AccountState }): ReactElement {
  const [isUsingForm, setIsUsingForm] = useState(false)

  if (account.browserSignInPending) return <WaitingForBrowser />
  if (isUsingForm) return <EmailPasswordForm account={account} onBack={() => setIsUsingForm(false)} />

  return (
    <Shell title="Sign in to Patchy" subtitle="Your questions and actions are saved to your account, so you can see them on any device.">
      <div className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <button
          type="button"
          onClick={() => void window.patchy.startBrowserSignIn('sign-in')}
          className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-violet-700"
        >
          Sign in with browser
          <span aria-hidden="true">↗</span>
        </button>
        <button
          type="button"
          onClick={() => void window.patchy.startBrowserSignIn('sign-up')}
          className="cursor-pointer rounded-xl border border-zinc-200 px-4 py-3 text-sm font-medium text-zinc-800 transition-colors hover:bg-zinc-50"
        >
          Create a free account
        </button>
        <p className="text-center text-xs leading-relaxed text-zinc-400">
          Opens the Patchy website. When you're signed in there, this window signs in by itself.
        </p>
      </div>
      <p className="mt-5 text-center">
        <button type="button" onClick={() => setIsUsingForm(true)} className="cursor-pointer text-xs text-zinc-400 hover:text-zinc-600 hover:underline">
          Use email and password here instead
        </button>
      </p>
    </Shell>
  )
}
