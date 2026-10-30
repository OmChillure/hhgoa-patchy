import { useEffect, useState, type FormEvent, type ReactElement, type ReactNode } from 'react'
import type { AccountState } from '../../../shared/account'
import { BarWall } from './BarWall'

type Mode = 'sign-in' | 'sign-up'

const MIN_PASSWORD_LENGTH = 6 // Supabase's default minimum

function Shell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }): ReactElement {
  return (
    <div className="relative flex h-full items-center justify-center overflow-hidden bg-ink px-6">
      <BarWall className="absolute inset-x-0 bottom-0 h-[45%] opacity-50" barCount={28} dip={110} />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(59,130,246,0.14),transparent_55%)]" />
      <div className="relative w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <span className="relative mb-5 flex size-11 items-center justify-center rounded-full bg-gradient-to-br from-blue-400 to-blue-700 shadow-[0_0_28px_rgba(59,130,246,0.6)]">
            <span className="absolute right-2.5 top-2.5 size-3 rounded-full bg-white" />
          </span>
          <h1 className="text-3xl font-light tracking-[-0.03em] text-white">{title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-400">{subtitle}</p>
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
      <div className="flex flex-col items-center gap-5 rounded-3xl border border-white/10 bg-black/70 p-6 shadow-[0_30px_100px_-20px_rgba(37,99,235,0.35)] backdrop-blur-xl">
        <span className="size-8 animate-spin rounded-full border-[3px] border-blue-500/20 border-t-blue-400" />
        <p className="text-center text-sm text-zinc-400">Waiting for the website…</p>
        <div className="flex w-full gap-2">
          <button
            type="button"
            onClick={() => void window.patchy.startBrowserSignIn('sign-in')}
            className="flex-1 cursor-pointer rounded-full border border-white/15 px-3 py-2 text-sm text-white hover:bg-white/5"
          >
            Open the page again
          </button>
          <button
            type="button"
            onClick={() => void window.patchy.cancelBrowserSignIn()}
            className="flex-1 cursor-pointer rounded-full border border-white/10 px-3 py-2 text-sm text-zinc-400 hover:bg-white/5 hover:text-white"
          >
            Cancel
          </button>
        </div>
      </div>
      <p className="mt-5 text-center text-xs text-zinc-500">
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
    'w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-blue-500/60 focus:bg-white/[0.06] focus:ring-4 focus:ring-blue-500/15'

  return (
    <Shell
      title={mode === 'sign-in' ? 'Sign in here' : 'Create an account here'}
      subtitle="Same account as the Patchy website."
    >
      <form onSubmit={submit} className="flex flex-col gap-3 rounded-3xl border border-white/10 bg-black/70 p-6 shadow-[0_30px_100px_-20px_rgba(37,99,235,0.35)] backdrop-blur-xl">
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-zinc-300">Email</span>
          <input type="email" required autoFocus autoComplete="email" value={email} onChange={(changeEvent) => setEmail(changeEvent.target.value)} placeholder="you@example.com" className={inputClass} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-zinc-300">Password</span>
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

        {error && <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">{error}</p>}
        {notice && <p className="rounded-xl border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-sm text-blue-100">{notice}</p>}

        <button
          type="submit"
          disabled={isWorking}
          className="mt-2 cursor-pointer rounded-full bg-white px-4 py-3 text-sm font-medium text-black transition hover:bg-zinc-200 disabled:cursor-wait disabled:opacity-60"
        >
          {isWorking ? 'One moment…' : mode === 'sign-in' ? 'Sign in' : 'Create account'}
        </button>
      </form>

      <div className="mt-5 flex flex-col items-center gap-2 text-sm">
        <button
          type="button"
          onClick={() => setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in')}
          className="cursor-pointer font-medium text-white hover:underline"
        >
          {mode === 'sign-in' ? 'New to Patchy? Create an account' : 'Already have an account? Sign in'}
        </button>
        <button type="button" onClick={onBack} className="cursor-pointer text-xs text-zinc-500 hover:text-zinc-300 hover:underline">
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
      <div className="flex flex-col gap-3 rounded-3xl border border-white/10 bg-black/70 p-6 shadow-[0_30px_100px_-20px_rgba(37,99,235,0.35)] backdrop-blur-xl">
        <button
          type="button"
          onClick={() => void window.patchy.startBrowserSignIn('sign-in')}
          className="flex cursor-pointer items-center justify-center gap-2 rounded-full bg-white px-4 py-3 text-sm font-medium text-black shadow-[0_0_30px_rgba(255,255,255,0.15)] transition hover:bg-zinc-200"
        >
          Sign in with browser
          <span aria-hidden="true">↗</span>
        </button>
        <button
          type="button"
          onClick={() => void window.patchy.startBrowserSignIn('sign-up')}
          className="cursor-pointer rounded-full border border-white/15 px-4 py-3 text-sm font-medium text-white transition hover:bg-white/5"
        >
          Create a free account
        </button>
        <p className="text-center text-xs leading-relaxed text-zinc-500">
          Opens the Patchy website. When you're signed in there, this window signs in by itself.
        </p>
      </div>
      <p className="mt-5 text-center">
        <button type="button" onClick={() => setIsUsingForm(true)} className="cursor-pointer text-xs text-zinc-500 hover:text-zinc-300 hover:underline">
          Use email and password here instead
        </button>
      </p>
    </Shell>
  )
}
