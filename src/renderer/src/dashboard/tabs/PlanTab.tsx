import { useEffect, useState, type ReactElement } from 'react'
import type { PlanStatus } from '../../../../main/payments/license'

export function PlanTab(): ReactElement {
  const [status, setStatus] = useState<PlanStatus>({ plan: 'free' })
  const [keyInput, setKeyInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  useEffect(() => {
    if (window.patchy?.getPlanStatus) {
      window.patchy.getPlanStatus().then(setStatus).catch(console.error)
    }
  }, [])

  async function handleActivate(): Promise<void> {
    if (!keyInput.trim()) return
    setLoading(true)
    setErrorMessage(null)
    setSuccessMessage(null)

    try {
      if (window.patchy?.activateLicense) {
        const result = await window.patchy.activateLicense(keyInput.trim())
        setStatus(result)
        if (result.plan === 'pro') {
          setSuccessMessage('Patchy Pro successfully activated! Enjoy unlimited lessons.')
          setKeyInput('')
        } else if (result.error) {
          setErrorMessage(result.error)
        }
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : String(err))
    } finally {
      setLoading(false)
    }
  }

  function handleOpenCheckout(): void {
    if (window.patchy?.openCheckout) {
      window.patchy.openCheckout()
    }
  }

  const isPro = status.plan === 'pro'

  return (
    <div className="flex h-full flex-col overflow-y-auto p-6">
      <div className="mb-6">
        <h2 className="text-xl font-bold tracking-tight text-zinc-900">Plan & Subscription</h2>
        <p className="text-sm text-zinc-500">Manage your Patchy license powered by Dodo Payments.</p>
      </div>

      <div className="grid max-w-4xl gap-6 md:grid-cols-2">
        {/* Free Plan Card */}
        <div
          className={`flex flex-col justify-between rounded-xl border p-5 transition ${
            !isPro
              ? 'border-violet-600/40 bg-white shadow-sm ring-1 ring-violet-600/20'
              : 'border-zinc-200 bg-zinc-50/50 opacity-80'
          }`}
        >
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-zinc-900">Patchy Free</h3>
              {!isPro && (
                <span className="rounded-full bg-violet-100 px-2.5 py-0.5 text-xs font-semibold text-violet-800">
                  Current Plan
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-zinc-500">Essential desktop AI assistance</p>
            <div className="mt-4 text-2xl font-black text-zinc-900">$0</div>

            <ul className="mt-5 space-y-2.5 text-xs text-zinc-600">
              <li className="flex items-center gap-2">
                <svg className="size-4 text-emerald-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                5 screen drawing lessons / day
              </li>
              <li className="flex items-center gap-2">
                <svg className="size-4 text-emerald-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                Bring your own CLI subscriptions
              </li>
              <li className="flex items-center gap-2">
                <svg className="size-4 text-emerald-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                Open tabs & travel searches
              </li>
              <li className="flex items-center gap-2 text-zinc-400">
                <svg className="size-4 text-zinc-300 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
                Standard OS voice only
              </li>
            </ul>
          </div>
        </div>

        {/* Pro Plan Card */}
        <div
          className={`flex flex-col justify-between rounded-xl border p-5 transition ${
            isPro
              ? 'border-violet-600 bg-white shadow-md ring-2 ring-violet-600/30'
              : 'border-zinc-200/90 bg-white shadow-sm hover:border-violet-300'
          }`}
        >
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-zinc-900">Patchy Pro</h3>
                <span className="rounded bg-gradient-to-r from-violet-600 to-indigo-600 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                  PRO
                </span>
              </div>
              {isPro && (
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                  Active
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-zinc-500">Unlimited power and premium voices</p>
            <div className="mt-4 flex items-baseline gap-1">
              <span className="text-2xl font-black text-zinc-900">$10</span>
              <span className="text-xs text-zinc-500">/ month (test mode)</span>
            </div>

            <ul className="mt-5 space-y-2.5 text-xs text-zinc-600">
              <li className="flex items-center gap-2">
                <svg className="size-4 text-violet-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                <span className="font-semibold text-zinc-900">Unlimited</span> drawing lessons on screen
              </li>
              <li className="flex items-center gap-2">
                <svg className="size-4 text-violet-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                High-quality ElevenLabs AI voices
              </li>
              <li className="flex items-center gap-2">
                <svg className="size-4 text-violet-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                Priority turn execution & zero latency
              </li>
              <li className="flex items-center gap-2">
                <svg className="size-4 text-violet-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                Direct developer support
              </li>
            </ul>
          </div>

          <div className="mt-6 border-t border-zinc-100 pt-4">
            {!isPro ? (
              <button
                type="button"
                onClick={handleOpenCheckout}
                className="w-full cursor-pointer rounded-lg bg-violet-600 py-2 text-center text-xs font-semibold text-white shadow-sm transition hover:bg-violet-700"
              >
                Upgrade with Dodo Payments
              </button>
            ) : (
              <div className="rounded-lg bg-violet-50 p-2.5 text-center text-xs text-violet-700">
                License key active: <span className="font-mono font-bold">••••{status.licenseLast4}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* License Key Activation Box */}
      <div className="mt-8 max-w-4xl rounded-xl border border-zinc-200/80 bg-white p-5 shadow-sm">
        <h3 className="text-sm font-semibold text-zinc-900">Already have a license key?</h3>
        <p className="mt-0.5 text-xs text-zinc-500">
          Paste the license key sent to your email after purchasing via Dodo Payments.
        </p>

        <div className="mt-3 flex gap-2">
          <input
            type="text"
            placeholder="e.g. dodo_lic_xxxxxxxxxxxx or test_key"
            value={keyInput}
            onChange={(e) => setKeyInput(e.target.value)}
            className="flex-1 rounded-lg border border-zinc-300 px-3 py-1.5 font-mono text-xs text-zinc-900 focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
          />
          <button
            type="button"
            disabled={loading || !keyInput.trim()}
            onClick={handleActivate}
            className="cursor-pointer rounded-lg bg-zinc-900 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-50"
          >
            {loading ? 'Activating...' : 'Activate'}
          </button>
        </div>

        {errorMessage && <p className="mt-2 text-xs font-medium text-rose-600">{errorMessage}</p>}
        {successMessage && <p className="mt-2 text-xs font-medium text-emerald-600">{successMessage}</p>}
      </div>
    </div>
  )
}
