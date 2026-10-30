import { useEffect, useState, type ReactElement } from 'react'
import { ArrowRightIcon, MonitorIcon } from '../components/icons'
import { desktopSignInLink, downloadUrl } from '../lib/desktop'
import { navigate } from '../lib/router'
import { useSession } from '../lib/session'
import { supabase } from '../lib/supabase'

/** One row of public.patchy_requests (see supabase/schema.sql), written by the desktop app. */
type PatchyRequest = {
  id: string
  created_at: string
  kind: 'turn' | 'action'
  level: string
  status: string | null
  title: string
  detail: { reply?: string; providerName?: string; durationMs?: number; error?: string } | null
}

const REQUESTS_SHOWN = 30

const statusStyles: Record<string, string> = {
  done: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20',
  approved: 'bg-blue-500/10 text-blue-300 border-blue-500/20',
  proposed: 'bg-amber-500/10 text-amber-200 border-amber-500/20',
  failed: 'bg-rose-500/10 text-rose-300 border-rose-500/20',
  rejected: 'bg-zinc-500/10 text-zinc-400 border-zinc-500/20'
}

function timeAgo(isoTime: string): string {
  const seconds = Math.round((Date.now() - new Date(isoTime).getTime()) / 1000)
  if (seconds < 60) return 'just now'
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return new Date(isoTime).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

function useRequests(userId: string | undefined): { requests: PatchyRequest[] | null; error: string | null } {
  const [requests, setRequests] = useState<PatchyRequest[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!supabase || !userId) return
    let isCurrent = true
    // Row level security already limits this to the signed-in user's rows.
    void supabase
      .from('patchy_requests')
      .select('id, created_at, kind, level, status, title, detail')
      .order('created_at', { ascending: false })
      .limit(REQUESTS_SHOWN)
      .then(({ data, error: queryError }) => {
        if (!isCurrent) return
        if (queryError) {
          setError(
            /relation .* does not exist|could not find the table/i.test(queryError.message)
              ? 'The patchy_requests table is missing: run supabase/schema.sql in your Supabase SQL editor.'
              : queryError.message
          )
        } else {
          setRequests((data ?? []) as PatchyRequest[])
        }
      })
    return () => {
      isCurrent = false
    }
  }, [userId])

  return { requests, error }
}

function RequestRow({ request }: { request: PatchyRequest }): ReactElement {
  const isQuestion = request.kind === 'turn'
  const detail = request.detail ?? {}
  const statusLabel = isQuestion ? (request.level === 'error' ? 'failed' : 'answered') : (request.status ?? 'proposed')
  const statusClass = statusStyles[isQuestion ? (request.level === 'error' ? 'failed' : 'done') : (request.status ?? 'proposed')]

  return (
    <li className="flex gap-4 px-5 py-4 transition-colors hover:bg-white/[0.02] sm:px-6">
      <span
        className={`mt-0.5 h-fit shrink-0 rounded-md px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${
          isQuestion ? 'bg-blue-500/15 text-blue-300' : 'bg-violet-500/15 text-violet-300'
        }`}
      >
        {isQuestion ? 'Ask' : 'Action'}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm text-white">{request.title}</p>
        {(detail.reply || detail.error) && (
          <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-zinc-400">{detail.reply ?? detail.error}</p>
        )}
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500">
          <span className={`rounded-full border px-2 py-px ${statusClass}`}>{statusLabel}</span>
          {detail.providerName && <span>{detail.providerName}</span>}
          {typeof detail.durationMs === 'number' && <span>{(detail.durationMs / 1000).toFixed(1)}s</span>}
          <span>{timeAgo(request.created_at)}</span>
        </p>
      </div>
    </li>
  )
}

export function Account(): ReactElement | null {
  const { session, isLoading } = useSession()
  const { requests, error } = useRequests(session?.user.id)
  const [isSigningOut, setIsSigningOut] = useState(false)

  useEffect(() => {
    if (!isLoading && !session) navigate('/login?next=/account', { replace: true })
  }, [isLoading, session])

  if (!session) return <div className="min-h-[100svh]" />

  const email = session.user.email ?? ''

  async function signOut(): Promise<void> {
    setIsSigningOut(true)
    await supabase?.auth.signOut({ scope: 'local' }) // keeps the desktop app signed in
    navigate('/', { replace: true })
  }

  return (
    <section className="relative min-h-[100svh] px-4 pb-24 pt-32 sm:px-6">
      <div className="absolute inset-x-0 top-0 h-96 bg-[radial-gradient(ellipse_at_top,rgba(59,130,246,0.18),transparent_65%)]" />
      <div className="relative mx-auto max-w-4xl">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-blue-400">Your account</p>
            <h1 className="mt-3 text-3xl font-medium tracking-tight text-white">Hi, {email.split('@')[0]}</h1>
            <p className="mt-1 text-sm text-zinc-400">{email}</p>
          </div>
          <button
            type="button"
            onClick={() => void signOut()}
            disabled={isSigningOut}
            className="cursor-pointer rounded-full border border-white/15 px-4 py-2 text-sm text-zinc-300 transition hover:bg-white/5 hover:text-white disabled:opacity-50"
          >
            Sign out
          </button>
        </div>

        <div className="relative mt-10 overflow-hidden rounded-3xl border border-blue-500/25 bg-gradient-to-br from-blue-950/50 via-panel to-panel p-7 sm:p-8">
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-blue-400/70 to-transparent" />
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="flex gap-4">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-blue-300">
                <MonitorIcon />
              </span>
              <div>
                <h2 className="font-medium text-white">Connect the desktop app</h2>
                <p className="mt-1 max-w-md text-sm leading-relaxed text-zinc-400">
                  Click Open Patchy. If the app isn't signed in yet, it brings you back here to confirm your password, then signs in by itself. Every question is saved here.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2.5">
              <a
                href={desktopSignInLink(email)}
                className="group inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-medium text-black transition hover:bg-zinc-200"
              >
                Open Patchy
                <ArrowRightIcon className="size-4 transition-transform group-hover:translate-x-0.5" />
              </a>
              {downloadUrl && (
                <a href={downloadUrl} className="rounded-full border border-white/15 px-5 py-2.5 text-sm text-white transition hover:bg-white/5">
                  Download
                </a>
              )}
            </div>
          </div>
          <p className="mt-5 text-xs text-zinc-500">
            Nothing happened? Start Patchy once (<code className="font-mono text-zinc-400">npm run dev</code>) so it can register patchy:// links, then try again.
          </p>
        </div>

        <div className="mt-10 overflow-hidden rounded-3xl border border-line bg-panel">
          <div className="flex items-center justify-between border-b border-line px-5 py-4 sm:px-6">
            <h2 className="font-medium text-white">Recent requests</h2>
            <span className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">Last {REQUESTS_SHOWN}</span>
          </div>
          {error ? (
            <p className="px-6 py-10 text-sm text-rose-300">{error}</p>
          ) : requests === null ? (
            <p className="px-6 py-10 text-sm text-zinc-500">Loading…</p>
          ) : requests.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-sm text-white">No requests yet</p>
              <p className="mt-1 text-sm text-zinc-500">Sign in to the desktop app and press Ctrl&nbsp;+&nbsp;Space to ask your first question.</p>
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.06]">
              {requests.map((request) => (
                <RequestRow key={request.id} request={request} />
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  )
}
