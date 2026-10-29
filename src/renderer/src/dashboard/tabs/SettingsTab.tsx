import { useEffect, useState, type ReactElement } from 'react'
import type { BuddyColor, BuddySize, PatchySettings, VoiceProvider } from '../../../../shared/providers'
import { useMicRecorder } from '../../voice/useMicRecorder'

export type SettingsTabProps = {
  onRestartOnboarding?: () => void
}

export function SettingsTab({ onRestartOnboarding }: SettingsTabProps): ReactElement {
  const [settings, setSettings] = useState<PatchySettings | null>(null)
  const [wisprKeyInput, setWisprKeyInput] = useState('')
  const [elevenLabsKeyInput, setElevenLabsKeyInput] = useState('')
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [micTestStatus, setMicTestStatus] = useState<string | null>(null)

  const mic = useMicRecorder()

  useEffect(() => {
    if (window.patchy?.getSettings) {
      window.patchy.getSettings().then(setSettings).catch(console.error)
    }
  }, [])

  if (!settings) {
    return <div className="p-8 text-sm text-zinc-500">Loading settings...</div>
  }

  async function updateSetting<K extends keyof PatchySettings>(key: K, value: PatchySettings[K]): Promise<void> {
    if (!window.patchy?.updateSettings) return
    const updated = await window.patchy.updateSettings({ [key]: value })
    setSettings(updated)
    flashMessage('Setting saved')
  }

  async function saveSecret(name: 'wispr' | 'elevenlabs', val: string): Promise<void> {
    if (!window.patchy?.setSecret) return
    await window.patchy.setSecret(name, val)
    if (name === 'wispr') setWisprKeyInput('')
    if (name === 'elevenlabs') setElevenLabsKeyInput('')
    const refreshed = await window.patchy.getSettings()
    setSettings(refreshed)
    flashMessage(`${name === 'wispr' ? 'Wispr' : 'ElevenLabs'} key updated`)
  }

  function flashMessage(msg: string): void {
    setStatusMessage(msg)
    setTimeout(() => setStatusMessage(null), 2500)
  }

  async function handleMicToggle(): Promise<void> {
    if (mic.isRecording) {
      try {
        const { audio } = await mic.stop()
        setMicTestStatus(`Recording captured (${(audio.byteLength / 1024).toFixed(1)} KB) - microphone is working!`)
      } catch (e) {
        setMicTestStatus(`Failed to stop: ${e instanceof Error ? e.message : String(e)}`)
      }
    } else {
      setMicTestStatus(null)
      try {
        await mic.start()
      } catch (e) {
        setMicTestStatus(`Microphone error: ${e instanceof Error ? e.message : String(e)}`)
      }
    }
  }

  const colors: { id: BuddyColor; label: string; bg: string }[] = [
    { id: 'violet', label: 'Violet', bg: 'bg-violet-600' },
    { id: 'emerald', label: 'Emerald', bg: 'bg-emerald-600' },
    { id: 'amber', label: 'Amber', bg: 'bg-amber-500' },
    { id: 'rose', label: 'Rose', bg: 'bg-rose-500' },
    { id: 'cyan', label: 'Cyan', bg: 'bg-cyan-500' }
  ]

  return (
    <div className="flex h-full flex-col overflow-y-auto p-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-zinc-900">Settings</h2>
          <p className="text-sm text-zinc-500">Configure voice, buddy appearance, and personal preferences.</p>
        </div>
        {statusMessage && (
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 animate-fade-in">
            {statusMessage}
          </span>
        )}
      </div>

      <div className="max-w-3xl space-y-6">
        {/* Voice & Speech */}
        <div className="rounded-xl border border-zinc-200/80 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-zinc-900">Voice & Speech</h3>
          <p className="mt-0.5 text-xs text-zinc-500">Speech-to-text and spoken feedback options.</p>

          <div className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700">Speech-to-Text Engine</label>
              <select
                value={settings.voiceProvider}
                onChange={(e) => updateSetting('voiceProvider', e.target.value as VoiceProvider)}
                className="mt-1.5 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-violet-500 focus:outline-none"
              >
                <option value="off">Off (Typed input only)</option>
                <option value="wispr">Wispr Flow (Primary)</option>
                <option value="elevenlabs">ElevenLabs Scribe (Fallback)</option>
              </select>
            </div>

            {/* Wispr API Key */}
            <div className="rounded-lg border border-zinc-100 bg-zinc-50/50 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-800">Wispr Flow API Key</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                    settings.wisprConfigured ? 'bg-emerald-100 text-emerald-800' : 'bg-zinc-200 text-zinc-600'
                  }`}
                >
                  {settings.wisprConfigured ? 'Configured' : 'Not set'}
                </span>
              </div>
              <div className="mt-2 flex gap-2">
                <input
                  type="password"
                  placeholder={settings.wisprConfigured ? '••••••••••••••••' : 'Paste Wispr API Key'}
                  value={wisprKeyInput}
                  onChange={(e) => setWisprKeyInput(e.target.value)}
                  className="flex-1 rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-xs text-zinc-900 focus:outline-none focus:ring-1 focus:ring-violet-500"
                />
                <button
                  type="button"
                  disabled={!wisprKeyInput.trim()}
                  onClick={() => saveSecret('wispr', wisprKeyInput)}
                  className="cursor-pointer rounded-md bg-zinc-900 px-3 py-1 text-xs font-medium text-white transition hover:bg-zinc-800 disabled:opacity-40"
                >
                  Save
                </button>
              </div>
            </div>

            {/* ElevenLabs API Key */}
            <div className="rounded-lg border border-zinc-100 bg-zinc-50/50 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-800">ElevenLabs API Key</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                    settings.elevenlabsConfigured ? 'bg-emerald-100 text-emerald-800' : 'bg-zinc-200 text-zinc-600'
                  }`}
                >
                  {settings.elevenlabsConfigured ? 'Configured' : 'Not set'}
                </span>
              </div>
              <div className="mt-2 flex gap-2">
                <input
                  type="password"
                  placeholder={settings.elevenlabsConfigured ? '••••••••••••••••' : 'Paste ElevenLabs API Key'}
                  value={elevenLabsKeyInput}
                  onChange={(e) => setElevenLabsKeyInput(e.target.value)}
                  className="flex-1 rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-xs text-zinc-900 focus:outline-none focus:ring-1 focus:ring-violet-500"
                />
                <button
                  type="button"
                  disabled={!elevenLabsKeyInput.trim()}
                  onClick={() => saveSecret('elevenlabs', elevenLabsKeyInput)}
                  className="cursor-pointer rounded-md bg-zinc-900 px-3 py-1 text-xs font-medium text-white transition hover:bg-zinc-800 disabled:opacity-40"
                >
                  Save
                </button>
              </div>
            </div>

            {/* Voice Output */}
            <div className="flex items-center justify-between pt-2">
              <div>
                <span className="text-xs font-medium text-zinc-800">Spoken Voice Output</span>
                <p className="text-[11px] text-zinc-500">Read Patchy answers out loud with ElevenLabs or OS voice</p>
              </div>
              <input
                type="checkbox"
                checked={settings.voiceEnabled}
                onChange={(e) => updateSetting('voiceEnabled', e.target.checked)}
                className="size-4 rounded text-violet-600 focus:ring-violet-500"
              />
            </div>

            {/* Mic Test */}
            <div className="border-t border-zinc-100 pt-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-medium text-zinc-800">Microphone Check</span>
                  <p className="text-[11px] text-zinc-500">Test your microphone input and volume waveform</p>
                </div>
                <button
                  type="button"
                  onClick={handleMicToggle}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    mic.isRecording
                      ? 'bg-rose-600 text-white animate-pulse'
                      : 'bg-violet-50 text-violet-700 hover:bg-violet-100'
                  }`}
                >
                  {mic.isRecording ? 'Stop Recording' : 'Test Microphone'}
                </button>
              </div>

              {mic.isRecording && (
                <div className="mt-3 flex items-center gap-3 rounded-lg bg-zinc-50 p-2.5">
                  <div className="size-2 rounded-full bg-rose-500 animate-ping" />
                  <div className="flex-1 h-2 rounded-full bg-zinc-200 overflow-hidden">
                    <div
                      className="h-full bg-violet-600 transition-all duration-75"
                      style={{ width: `${Math.round(mic.level * 100)}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-mono text-zinc-500">{Math.round(mic.level * 100)}%</span>
                </div>
              )}

              {micTestStatus && <p className="mt-2 text-xs font-medium text-zinc-700">{micTestStatus}</p>}
            </div>
          </div>
        </div>

        {/* Buddy Appearance */}
        <div className="rounded-xl border border-zinc-200/80 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-zinc-900">Buddy Appearance</h3>
          <p className="mt-0.5 text-xs text-zinc-500">Customize how Patchy lives on your desktop.</p>

          <div className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700">Buddy Size</label>
              <div className="mt-1.5 flex gap-2">
                {(['S', 'M', 'L'] as BuddySize[]).map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => updateSetting('buddySize', size)}
                    className={`cursor-pointer flex-1 rounded-lg border py-1.5 text-xs font-semibold transition ${
                      settings.buddySize === size
                        ? 'border-violet-600 bg-violet-50 text-violet-700'
                        : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50'
                    }`}
                  >
                    {size === 'S' ? 'Small' : size === 'M' ? 'Medium' : 'Large'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700">Accent Color</label>
              <div className="mt-2 flex gap-3">
                {colors.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => updateSetting('buddyColor', c.id)}
                    className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs cursor-pointer transition ${
                      settings.buddyColor === c.id
                        ? 'border-zinc-900 font-semibold text-zinc-900 bg-zinc-50 ring-1 ring-zinc-900'
                        : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50'
                    }`}
                  >
                    <span className={`size-3 rounded-full ${c.bg}`} />
                    <span>{c.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <div>
                <span className="text-xs font-medium text-zinc-800">Show Buddy on Startup</span>
                <p className="text-[11px] text-zinc-500">Automatically display the cursor buddy when Patchy opens</p>
              </div>
              <input
                type="checkbox"
                checked={settings.showBuddyOnStart}
                onChange={(e) => updateSetting('showBuddyOnStart', e.target.checked)}
                className="size-4 rounded text-violet-600 focus:ring-violet-500"
              />
            </div>
          </div>
        </div>

        {/* Local Area & Food */}
        <div className="rounded-xl border border-zinc-200/80 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-zinc-900">Location</h3>
          <p className="mt-0.5 text-xs text-zinc-500">Used for Swiggy and Zomato food delivery search links.</p>

          <div className="mt-3">
            <label className="block text-xs font-medium text-zinc-700">Home City</label>
            <input
              type="text"
              value={settings.homeCity}
              onChange={(e) => updateSetting('homeCity', e.target.value)}
              placeholder="e.g. Pune, Mumbai, Bangalore, Delhi..."
              className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3 py-1.5 text-xs text-zinc-900 focus:border-violet-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Onboarding */}
        <div className="rounded-xl border border-zinc-200/80 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-zinc-900">Welcome Walkthrough</h3>
              <p className="text-xs text-zinc-500">Revisit the first-run orientation guide</p>
            </div>
            <button
              type="button"
              onClick={onRestartOnboarding}
              className="cursor-pointer rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50"
            >
              Reopen Walkthrough
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
