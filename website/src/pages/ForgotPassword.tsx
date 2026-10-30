import { useState, type FormEvent, type ReactElement } from 'react'
import { AuthLayout, Field, Notice, SubmitButton } from '../components/AuthLayout'
import { Link } from '../lib/router'
import { friendlyAuthError, supabase } from '../lib/supabase'

export function ForgotPassword(): ReactElement {
  const [email, setEmail] = useState('')
  const [isWorking, setIsWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isSent, setIsSent] = useState(false)

  async function submit(formEvent: FormEvent): Promise<void> {
    formEvent.preventDefault()
    if (!supabase || isWorking) return
    setIsWorking(true)
    setError(null)
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`
    })
    setIsWorking(false)
    if (resetError) setError(friendlyAuthError(resetError.message))
    else setIsSent(true)
  }

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="We'll email you a link to choose a new one."
      footer={
        <Link to="/login" className="font-medium text-white hover:underline">
          Back to sign in
        </Link>
      }
    >
      {isSent ? (
        <Notice tone="success">If there's an account for {email.trim()}, a reset link is on its way.</Notice>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Field label="Email" type="email" required autoFocus autoComplete="email" value={email} onChange={(changeEvent) => setEmail(changeEvent.target.value)} placeholder="you@example.com" />
          {error && <Notice tone="error">{error}</Notice>}
          <SubmitButton isWorking={isWorking}>Send reset link</SubmitButton>
        </form>
      )}
    </AuthLayout>
  )
}
