import { useEffect, useState, type FormEvent, type ReactElement } from 'react'
import { AuthLayout, Field, Notice, SubmitButton } from '../components/AuthLayout'
import { Link, navigate } from '../lib/router'
import { useSession } from '../lib/session'
import { friendlyAuthError, supabase } from '../lib/supabase'

const MIN_PASSWORD_LENGTH = 6 // Supabase's default minimum

export function Signup(): ReactElement {
  const { session } = useSession()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isWorking, setIsWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmationSentTo, setConfirmationSentTo] = useState<string | null>(null)

  useEffect(() => {
    if (session) navigate('/account', { replace: true })
  }, [session])

  async function submit(formEvent: FormEvent): Promise<void> {
    formEvent.preventDefault()
    if (!supabase || isWorking) return
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Use at least ${MIN_PASSWORD_LENGTH} characters for your password.`)
      return
    }

    setIsWorking(true)
    setError(null)
    const cleanEmail = email.trim()
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      // The confirmation email links back here and lands signed in on the account page.
      options: { emailRedirectTo: `${window.location.origin}/account` }
    })
    setIsWorking(false)

    if (signUpError) {
      setError(friendlyAuthError(signUpError.message))
    } else if (!data.session) {
      // Email confirmation is on (Supabase's default): no session until the link is clicked.
      setConfirmationSentTo(cleanEmail)
    }
  }

  if (confirmationSentTo) {
    return (
      <AuthLayout title="Check your inbox" subtitle={<>We sent a confirmation link to <span className="text-white">{confirmationSentTo}</span>.</>}>
        <ol className="space-y-3 text-sm text-zinc-300">
          <li>1. Open the email and click the link. You'll come back here, signed in.</li>
          <li>2. Open the Patchy desktop app and sign in with the same email and password.</li>
        </ol>
        <p className="mt-6 text-xs text-zinc-500">
          No email after a minute? Check spam, or{' '}
          <button type="button" onClick={() => setConfirmationSentTo(null)} className="cursor-pointer text-zinc-300 underline-offset-2 hover:underline">
            try again
          </button>
          .
        </p>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="One account for the website and the Patchy desktop app. Every question you ask is saved to it."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-white hover:underline">
            Sign in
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
          minLength={MIN_PASSWORD_LENGTH}
          autoComplete="new-password"
          value={password}
          onChange={(changeEvent) => setPassword(changeEvent.target.value)}
          placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
        />
        {error && <Notice tone="error">{error}</Notice>}
        <SubmitButton isWorking={isWorking}>Create account</SubmitButton>
      </form>
    </AuthLayout>
  )
}
