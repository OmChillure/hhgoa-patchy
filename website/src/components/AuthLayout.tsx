import type { InputHTMLAttributes, ReactElement, ReactNode } from 'react'
import { isSupabaseConfigured, notConfiguredMessage } from '../lib/supabase'
import { BarWall } from './BarWall'

type AuthLayoutProps = {
  title: string
  subtitle?: ReactNode
  children: ReactNode
  footer?: ReactNode
}

/** Centered card over a faint bar wall: sign in, sign up and password pages. */
export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps): ReactElement {
  return (
    <section className="relative flex min-h-[100svh] items-center justify-center overflow-hidden px-4 pb-16 pt-32">
      <BarWall className="absolute inset-x-0 bottom-0 h-[45%] opacity-50" dip={120} />
      <div className="relative z-10 w-full max-w-[400px]">
        <div className="rounded-3xl border border-white/10 bg-black/70 p-7 shadow-[0_30px_100px_-20px_rgba(37,99,235,0.35)] backdrop-blur-xl sm:p-8">
          <h1 className="text-2xl font-medium tracking-tight text-white">{title}</h1>
          {subtitle && <p className="mt-2 text-sm leading-relaxed text-zinc-400">{subtitle}</p>}
          {!isSupabaseConfigured && <Notice tone="error">{notConfiguredMessage}</Notice>}
          <div className="mt-7">{children}</div>
        </div>
        {footer && <div className="mt-6 text-center text-sm text-zinc-400">{footer}</div>}
      </div>
    </section>
  )
}

type FieldProps = InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: ReactNode }

export function Field({ label, hint, ...inputProps }: FieldProps): ReactElement {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="flex items-center justify-between text-xs font-medium text-zinc-300">
        {label}
        {hint}
      </span>
      <input
        {...inputProps}
        className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-blue-500/60 focus:bg-white/[0.06] focus:ring-4 focus:ring-blue-500/15"
      />
    </label>
  )
}

export function SubmitButton({ isWorking, children }: { isWorking: boolean; children: ReactNode }): ReactElement {
  return (
    <button
      type="submit"
      disabled={isWorking || !isSupabaseConfigured}
      className="mt-2 w-full cursor-pointer rounded-full bg-white px-5 py-3 text-sm font-medium text-black transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {isWorking ? 'One moment…' : children}
    </button>
  )
}

export function Notice({ tone, children }: { tone: 'error' | 'info' | 'success'; children: ReactNode }): ReactElement {
  const toneClass = {
    error: 'border-rose-500/30 bg-rose-500/10 text-rose-200',
    info: 'border-blue-500/30 bg-blue-500/10 text-blue-100',
    success: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-100'
  }[tone]
  return (
    <p role={tone === 'error' ? 'alert' : 'status'} className={`mt-5 rounded-xl border px-3.5 py-2.5 text-sm leading-relaxed ${toneClass}`}>
      {children}
    </p>
  )
}
