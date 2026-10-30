# Patchy: features you can build now

Each feature below can be built **on its own, in parallel**, without waiting for the core (buddy, drawing,
providers). Pick one, put your name next to it, and work on a branch. The core team wires finished pieces in.

Already working: tray app, dashboard tabs, AI answers through your own Claude Code / Codex / Grok login,
purple buddy cursor, screenshots, step-by-step drawing on screen, Ctrl+Space to start/stop.
Read [CLAUDE.md](CLAUDE.md) for the full picture and how to run the app (`npm install`, `npm run dev`).

## Ground rules

- **Branch per feature:** `feature/<short-name>`. Small commits, conventional messages (`feat: ...`, `fix: ...`).
- **Don't edit the core files** (others are changing them): `src/main/buddy.ts`, `lesson.ts`, `turn.ts`,
  `capture.ts`, `src/main/providers/*`, `src/renderer/src/overlay/*`. If you need something from them,
  write it down in your PR instead.
- **Shared files** (`src/shared/patchy-api.ts`, `src/preload/index.ts`, `src/main/ipc.ts`): add new entries at
  the end only, so merges stay easy.
- **Stack:** Electron + TypeScript (strict) + React + Tailwind. Light theme: white, zinc text, violet accent.
  Look at existing tabs in `src/renderer/src/dashboard/tabs/` and match them.
- **Secrets:** API keys only in the main process, never in renderer code, never committed. `.env` is gitignored.
- Run `npm run typecheck` before every PR.

## Overview

| # | Feature | Size | Needs | Owner |
|---|---|---|---|---|
| 1 | Site registry: pre-filled search links | S | nothing | |
| 2 | Itinerary view | S | nothing | |
| 3 | Actions tab with approve / reject | M | nothing | |
| 4 | Speech-to-text module (Wispr Flow + ElevenLabs) | M | API keys | |
| 5 | Text-to-speech module | S | ElevenLabs key (optional) | |
| 6 | Mic recorder | S | nothing | |
| 7 | Dodo Payments license + Plan tab | M | Dodo test account | |
| 8 | Settings tab | M | nothing | |
| 9 | First-run onboarding | M | nothing | |
| 10 | Linux packaging (AppImage + .deb) | M | nothing | |
| 11 | Windows port testing | M | a Windows PC | |
| 12 | Unit tests for pure logic | S | nothing | |
| 13 | README, demo script, pitch | S | nothing | |

S = a few hours, M = half a day.

---

## 1. Site registry: pre-filled search links

Patchy opens browser tabs with searches already filled in (no third-party APIs). The model only returns a
structured search; this module turns it into a URL.

- **Create:** `src/main/actions/site-urls.ts` (pure functions, no Electron imports).
- **Contract:**
  ```ts
  export type SiteSearch =
    | { site: 'swiggy' | 'zomato'; query: string; city?: string }
    | { site: 'google_flights' | 'skyscanner' | 'ixigo_trains' | 'redbus'; from: string; to: string; date: string; passengers?: number }
    | { site: 'booking' | 'makemytrip_hotels'; city: string; checkIn: string; checkOut: string; guests?: number }

  export type SiteInfo = { id: SiteSearch['site']; label: string; category: 'food' | 'flights' | 'trains' | 'buses' | 'hotels' }

  export const SITES: SiteInfo[]
  /** Returns a URL that opens the site's results page, or the site's home page if it has no usable search link. */
  export function buildSearchUrl(search: SiteSearch): { url: string; prefilled: boolean }
  ```
- **Done when:** every site in the table opens the right results page in a desktop browser (test by hand,
  note the date you tested in a comment next to each builder). Dates are `YYYY-MM-DD` in, converted to whatever
  each site wants. Cities/stations: keep a small lookup for common Indian cities (e.g. Pune → PNQ, Goa → GOI,
  Mumbai → BOM; railway codes for ixigo).
- **Also check:** does ordering work on Swiggy/Zomato web on desktop, or do they push to the phone app? Write
  the answer in your PR.

## 2. Itinerary view

- **Create:** `src/renderer/src/dashboard/ItineraryCard.tsx`.
- **Contract (props):**
  ```ts
  type Itinerary = {
    title: string                        // "Goa, 3 days"
    days: { day: number; date?: string; items: { time?: string; text: string; link?: string }[] }[]
  }
  ```
- **Done when:** it looks good with mock data (a 3-day trip), links open in the browser
  (`<a target="_blank">` already opens externally), and it handles 1 to 7 days. Add a dev-only preview
  (e.g. render it in the Home tab behind a `?preview=itinerary` check, or a story file) so it can be reviewed.

## 3. Actions tab with approve / reject

Everything Patchy proposes or does shows up here. Things that touch the outside world (opening tabs) wait for
Approve.

- **Build:** replace the placeholder in `App.tsx` with `src/renderer/src/dashboard/tabs/ActionsTab.tsx`.
- **Data:** action events from `useEvents()` with `kind: 'action'` (type `PatchyEvent` in
  `src/shared/events.ts`). `status` is `proposed | approved | done | failed | rejected`. Assume
  `detail` looks like:
  ```ts
  { actionId: string; type: 'open_tabs' | 'show_itinerary'; reason: string; searches?: SiteSearch[]; itinerary?: Itinerary }
  ```
- **Add IPC (end of the shared files):** `actions:respond` with `(actionId: string, approve: boolean)`.
  In `ipc.ts`, for now just record a follow-up event with the new status; the core team hooks up the real effect.
- **Done when:** proposed actions show Approve / Reject buttons, the rest show their status, newest first, with
  the itinerary rendered via feature 2 and the list of tabs via feature 1's labels. The sidebar badge already
  counts `proposed` actions.

## 4. Speech-to-text module

- **Create:** `src/main/voice/types.ts`, `src/main/voice/stt-wispr.ts`, `src/main/voice/stt-elevenlabs.ts`.
- **Contract:**
  ```ts
  export interface SpeechToText {
    id: 'wispr' | 'elevenlabs'
    name: string
    isConfigured(): boolean                       // key present
    transcribe(audio: Buffer, mimeType: string): Promise<string>
  }
  ```
- **Notes:** Wispr Flow API keys may need a request to enterprise@wisprflow.ai (ask on day 0). ElevenLabs
  speech-to-text is self-serve. **Use their official docs for endpoints; don't guess.** Keys from `.env`
  (`WISPR_API_KEY`, `ELEVENLABS_API_KEY`) for now; Settings (feature 8) will store them later.
- **Done when:** a small script or test transcribes a sample `.webm`/`.wav` with each provider, errors are
  readable ("Wispr key missing", "ElevenLabs quota exceeded"), and nothing logs the key.

## 5. Text-to-speech module

- **Create:** `src/main/voice/tts.ts`.
- **Contract:**
  ```ts
  export interface TextToSpeech {
    /** Audio for the renderer to play, or null to use the OS voice (speechSynthesis) instead. */
    synthesize(text: string): Promise<{ audio: Buffer; mimeType: string } | null>
  }
  ```
- **Done when:** with `ELEVENLABS_API_KEY` set it returns audio (voice from `ELEVENLABS_VOICE_ID`); without a key
  it returns null. Also write a tiny renderer helper `speak(textOrAudio)` that plays the audio or falls back to
  `speechSynthesis`, and **resolves when speech finishes** (drawing steps will wait for it). On Linux,
  `speechSynthesis` needs `speech-dispatcher`; detect "no voices" and log a warning.

## 6. Mic recorder

- **Create:** `src/renderer/src/voice/useMicRecorder.ts`.
- **Contract:**
  ```ts
  function useMicRecorder(): {
    start(): Promise<void>
    stop(): Promise<{ audio: ArrayBuffer; mimeType: string }>
    isRecording: boolean
    level: number   // 0..1, for a pulsing waveform
  }
  ```
- **Done when:** works in an Electron renderer (`getUserMedia` + `MediaRecorder`), asks for mic permission
  once, `level` updates ~30 times a second, and errors (no mic, permission denied) are clear. Demo it with a
  temporary button in the Settings tab.

## 7. Dodo Payments license + Plan tab

Patchy is free with limits; Patchy Pro is sold through Dodo Payments (they handle payment and tax). No backend:
the user pastes the license key Dodo emails them.

- **Create:** `src/main/payments/license.ts`, `src/main/payments/plan.ts`,
  `src/renderer/src/dashboard/tabs/PlanTab.tsx` (replace the placeholder in `App.tsx`).
- **Contract:**
  ```ts
  type PlanStatus = { plan: 'free' | 'pro'; licenseLast4?: string; validatedAt?: string; error?: string }
  activateLicense(key: string): Promise<PlanStatus>
  getPlanStatus(): PlanStatus                 // cached; re-validate on start and daily, 3-day offline grace
  limitsFor(plan): { lessonsPerDay: number | null; providers: 'cli' | 'all' }
  ```
- **Notes:** use Dodo **test mode**. Create a "Patchy Pro" product with license keys enabled. Check Dodo's docs
  for the license activate/validate endpoints. **No Dodo secret key in the app.** Never log or store the full
  key in events (last 4 chars only). Store the key in `userData` (Electron `safeStorage` if available).
- **Done when:** Upgrade button opens the Dodo checkout URL in the browser, pasting a test key flips the tab to
  Pro, an invalid key shows a clear error.

## 8. Settings tab

- **Build:** `src/renderer/src/dashboard/tabs/SettingsTab.tsx` (replace the placeholder) + extend the
  settings file in `src/main/settings.ts` (add fields; keep `activeProviderId`).
- **Fields:** voice provider (Wispr / ElevenLabs / off), API keys (masked inputs, saved in main, never sent
  back to the renderer in full), voice on/off, buddy size (S/M/L) and color, home city (for food searches),
  show buddy on start.
- **IPC:** `settings:update(partial)` at the end of the shared files; `settings:get` already exists. Keys go
  through a separate `settings:set-secret(name, value)` that only returns `{ isSet: boolean }`.
- **Done when:** values persist across restarts and the form validates (e.g. city required for food).

## 9. First-run onboarding

- **Build:** a welcome flow shown in the dashboard when `settings.onboardingDone` is false.
- **Steps:** what Patchy is → pick/login an AI provider (reuse `window.patchy.listProviders` and
  `openProviderTerminal`) → "Press Ctrl+Space and ask about your screen" try-it step → Linux tip if
  `getAppInfo().sessionType === 'wayland'` (log into "Ubuntu on Xorg" for the full buddy) → done.
- **Done when:** it shows once, can be skipped, and can be re-opened from Settings.

## 10. Linux packaging (AppImage + .deb)

- **Add:** `electron-builder` + config (`electron-builder.yml`), `npm run dist:linux`.
- **Must:** app name Patchy, icon `resources/icon.png`, `resources/` shipped next to the app, desktop entry,
  and **launch with `--ozone-platform=x11`** (needed on Wayland; packaged builds also relaunch with it, see
  `src/main/index.ts`).
- **Done when:** the AppImage and .deb install and run on Ubuntu (Xorg and Wayland sessions), tray icon shows,
  buddy appears, Ctrl+Space works on Xorg.

## 11. Windows port testing

- **Needs:** a Windows 10/11 PC with Node 24 and at least one of the CLIs (Claude Code / Codex / Grok) logged in.
- **Test and fix:** CLI detection (`src/main/providers/find-binary.ts`, `.cmd` shims), Install/Log in buttons
  (PowerShell terminal in `src/main/platform/terminal.ts`), overlay transparency and click-through, cursor
  following, screenshots, drawing alignment on 125%/150% display scaling, Ctrl+Space.
- **Done when:** a written checklist of what works, with fixes for what doesn't (provider files are core: send
  those fixes as a separate small PR so the core team can review).

## 12. Unit tests for pure logic

- **Add:** `vitest` as a dev dependency and `npm test`.
- **Cover:** `src/main/reply-schema.ts` (`parseReplyText`, `toPatchyReply`: fenced JSON, chatter around JSON,
  bad shapes dropped, too many steps trimmed), feature 1's `buildSearchUrl`, and the coordinate mapping in
  `src/main/lesson.ts` (export the helpers if needed, in a separate tiny PR).
- **Done when:** `npm test` passes and runs in under 10 seconds.

## 13. README, demo script, pitch

- **README.md:** what Patchy is (credit: inspired by Clicky by Farza), screenshots/GIF, install, how to use
  (Ctrl+Space, providers, drawing), Linux/Wayland note, privacy (screens only captured when you ask, login
  tokens never read).
- **Demo script (2 minutes):** explain a trading chart with drawings → explain a paused YouTube coding video →
  "plan a Goa trip for Saturday and order biryani tonight" → tabs open → buddy points at the cheapest option.
- **Pitch:** 3-5 slides: problem, demo, how it's different (draws on screen, takes actions, uses the AI you
  already pay for, Linux + Windows), what's next.
