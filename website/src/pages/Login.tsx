import { useEffect, useState, type FormEvent, type ReactElement } from 'react'
import { AuthLayout, Field, Notice, SubmitButton } from '../components/AuthLayout'
import { Link, navigate, useSearchParam } from '../lib/router'
import { useSession } from '../lib/session'
import { friendlyAuthError, supabase } from '../lib/supabase'

/** Only same-site paths, so a crafted ?next= link can't bounce users to another website. */
export function safeNextPath(next: string | null): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/account'
}

export function Login(): ReactElement {
  const { session } = useSession()
  const nextPath = safeNextPath(useSearchParam('next'))
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isWorking, setIsWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (session) navigate(nextPath, { replace: true })
  }, [session, nextPath])

  async function submit(formEvent: FormEvent): Promise<void> {
    formEvent.preventDefault()
    if (!supabase || isWorking) return
    setIsWorking(true)
    setError(null)
    const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setIsWorking(false)
    if (signInError) setError(friendlyAuthError(signInError.message))
    // On success the session change above navigates on.
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to see your Patchy history and connect the desktop app."
      footer={
        <>
          New to Patchy?{' '}
          <Link to="/signup" className="font-medium text-white hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Email" type="email" required autoFocus autoComplete="email" value={email} onChange={(changeEvent) => setEmail(changeEvent.target.value)} placeholder="you@example.com" />
        <Field
          label="Password"
          type="password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(changeEvent) => setPassword(changeEvent.target.value)}
          hint={
            <Link to="/forgot-password" className="font-normal text-zinc-500 hover:text-white">
              Forgot?
            </Link>
          }
        />
        {error && <Notice tone="error">{error}</Notice>}
        <SubmitButton isWorking={isWorking}>Sign in</SubmitButton>
      </form>
    </AuthLayout>
  )
}
