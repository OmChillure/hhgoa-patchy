import { useEffect, useState, type ReactElement } from 'react'
import type { ProviderStatus } from '../../../shared/providers'

export type OnboardingModalProps = {
  onComplete: () => void
}

export function OnboardingModal({ onComplete }: OnboardingModalProps): ReactElement {
  const [step, setStep] = useState<number>(1)
  const [providers, setProviders] = useState<ProviderStatus[]>([])
  const [activeProviderId, setActiveProviderId] = useState<string | null>(null)
  const [isWayland, setIsWayland] = useState(false)

  useEffect(() => {
    if (window.patchy) {
      window.patchy.listProviders().then(setProviders).catch(console.error)
      window.patchy.getSettings().then((s) => setActiveProviderId(s.activeProviderId)).catch(console.error)
      window.patchy.getAppInfo().then((info) => setIsWayland(info.sessionType === 'wayland')).catch(console.error)
    }
  }, [])

  async function handleSelectProvider(id: ProviderStatus['id']): Promise<void> {
    setActiveProviderId(id)
    if (window.patchy?.setActiveProvider) {
      await window.patchy.setActiveProvider(id)
    }
  }

  function handleOpenTerminal(id: ProviderStatus['id'], purpose: 'install' | 'login'): void {
    if (window.patchy?.openProviderTerminal) {
      window.patchy.openProviderTerminal(id, purpose)
    }
  }

  async function handleFinish(): Promise<void> {
    if (window.patchy?.updateSettings) {
      await window.patchy.updateSettings({ onboardingDone: true })
    }
    onComplete()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-zinc-100 flex flex-col justify-between min-h-[420px]">
        {/* Step 1: Welcome */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-violet-600 text-white shadow-md shadow-violet-200">
              <span className="text-xl font-bold">✨</span>
            </div>
            <div>
              <h2 className="text-xl font-bold text-zinc-900">Meet Patchy</h2>
              <p className="mt-1 text-sm text-zinc-600 leading-relaxed">
                Your personal AI desktop buddy. Patchy lives by your cursor, sees what you’re looking at, and{' '}
                <span className="font-semibold text-violet-700">draws step-by-step lessons</span> right on your screen to explain
                charts, code, tutorials, and workflows.
              </p>
            </div>

            <div className="rounded-xl bg-violet-50/70 p-4 border border-violet-100 text-xs text-violet-900 space-y-2">
              <div className="font-semibold">Bring your own subscription:</div>
              <p className="text-zinc-600">
                Patchy connects directly to the official CLIs you already use (Claude Code, Codex, Grok). No API keys or credit card required.
              </p>
            </div>
          </div>
        )}

        {/* Step 2: Choose AI Provider */}
        {step === 2 && (
          <div className="space-y-3">
            <h2 className="text-lg font-bold text-zinc-900">Connect your AI Provider</h2>
            <p className="text-xs text-zinc-500">Pick which AI CLI Patchy will run on your machine.</p>

            <div className="space-y-2 mt-3 max-h-60 overflow-y-auto pr-1">
              {providers.map((p) => {
                const isSelected = activeProviderId === p.id
                const isReady = p.installed && p.loggedIn

                return (
                  <div
                    key={p.id}
                    onClick={() => isReady && handleSelectProvider(p.id)}
                    className={`flex items-center justify-between rounded-xl border p-3 cursor-pointer transition ${
                      isSelected
                        ? 'border-violet-600 bg-violet-50/50 shadow-xs'
                        : isReady
                          ? 'border-zinc-200 hover:border-zinc-300 bg-white'
                          : 'border-zinc-200 bg-zinc-50/60 opacity-80'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-zinc-900">{p.name}</span>
                        {isReady ? (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-800">
                            Ready
                          </span>
                        ) : (
                          <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-[10px] font-medium text-zinc-600">
                            {!p.installed ? 'Not installed' : 'Not logged in'}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-zinc-500">{p.account ?? p.vendor}</p>
                    </div>

                    {!isReady && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleOpenTerminal(p.id, !p.installed ? 'install' : 'login')
                        }}
                        className="cursor-pointer rounded-lg bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-zinc-800"
                      >
                        {!p.installed ? 'Install' : 'Log In'}
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Step 3: Hotkey & How to Ask */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-zinc-900 text-white shadow-md">
              <span className="font-mono text-sm font-bold">Ctrl+␣</span>
            </div>
            <div>
              <h2 className="text-lg font-bold text-zinc-900">Ask about your screen anytime</h2>
              <p className="mt-1 text-sm text-zinc-600 leading-relaxed">
                Press <kbd className="rounded bg-zinc-100 px-2 py-1 font-mono text-xs font-semibold text-zinc-800 border">Ctrl+Space</kbd>{' '}
                anywhere to bring up Patchy.
              </p>
            </div>

            <div className="rounded-xl border border-zinc-100 bg-zinc-50/60 p-4 space-y-2 text-xs text-zinc-700">
              <p className="font-semibold text-zinc-900">Try asking things like:</p>
              <ul className="list-disc pl-4 space-y-1 text-zinc-600">
                <li>&ldquo;Explain this chart and draw the support and resistance lines&rdquo;</li>
                <li>&ldquo;Where is the bug in this code on my screen?&rdquo;</li>
                <li>&ldquo;Plan a 3-day trip to Goa with flights and hotel search tabs&rdquo;</li>
              </ul>
            </div>

            {isWayland && (
              <div className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800 border border-amber-200">
                <strong>Linux Wayland detected:</strong> For seamless cursor tracking and overlays, switch to{' '}
                <span className="font-semibold">Ubuntu on Xorg</span> at login.
              </div>
            )}
          </div>
        )}

        {/* Navigation footer */}
        <div className="mt-6 flex items-center justify-between border-t border-zinc-100 pt-4">
          <div className="flex gap-1.5">
            {[1, 2, 3].map((s) => (
              <span
                key={s}
                className={`h-1.5 rounded-full transition-all ${
                  step === s ? 'w-6 bg-violet-600' : 'w-2 bg-zinc-200'
                }`}
              />
            ))}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleFinish}
              className="cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-800"
            >
              Skip
            </button>
            {step < 3 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                className="cursor-pointer rounded-lg bg-violet-600 px-4 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-violet-700"
              >
                Next
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinish}
                className="cursor-pointer rounded-lg bg-violet-600 px-4 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-violet-700"
              >
                Get Started
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
