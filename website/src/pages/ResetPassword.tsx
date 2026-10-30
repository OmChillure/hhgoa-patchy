import { useState, type FormEvent, type ReactElement } from 'react'
import { AuthLayout, Field, Notice, SubmitButton } from '../components/AuthLayout'
import { Link } from '../lib/router'
import { useSession } from '../lib/session'
import { friendlyAuthError, supabase } from '../lib/supabase'

const MIN_PASSWORD_LENGTH = 6

/** Where the reset email lands: Supabase signs the user in from the link, then they pick a new password. */
export function ResetPassword(): ReactElement {
  const { session, isLoading } = useSession()
  const [password, setPassword] = useState('')
  const [isWorking, setIsWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isDone, setIsDone] = useState(false)

  async function submit(formEvent: FormEvent): Promise<void> {
    formEvent.preventDefault()
    if (!supabase || isWorking) return
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Use at least ${MIN_PASSWORD_LENGTH} characters.`)
      return
    }
    setIsWorking(true)
    setError(null)
    const { error: updateError } = await supabase.auth.updateUser({ password })
    setIsWorking(false)
    if (updateError) setError(friendlyAuthError(updateError.message))
    else setIsDone(true)
  }

  if (isLoading) return <AuthLayout title="Choose a new password">{null}</AuthLayout>

  if (!session) {
    return (
      <AuthLayout title="This link has expired" subtitle="Reset links work once and only for a short time.">
        <Link to="/forgot-password" className="block rounded-full bg-white px-5 py-3 text-center text-sm font-medium text-black hover:bg-zinc-200">
          Send a new link
        </Link>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="Choose a new password" subtitle={<>For <span className="text-white">{session.user.email}</span></>}>
      {isDone ? (
        <>
          <Notice tone="success">Password updated. Use it next time you sign in, on the website or in the desktop app.</Notice>
          <Link to="/account" className="mt-5 block rounded-full bg-white px-5 py-3 text-center text-sm font-medium text-black hover:bg-zinc-200">
            Go to your account
          </Link>
        </>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Field label="New password" type="password" required autoFocus minLength={MIN_PASSWORD_LENGTH} autoComplete="new-password" value={password} onChange={(changeEvent) => setPassword(changeEvent.target.value)} />
          {error && <Notice tone="error">{error}</Notice>}
          <SubmitButton isWorking={isWorking}>Save password</SubmitButton>
        </form>
      )}
    </AuthLayout>
  )
}
