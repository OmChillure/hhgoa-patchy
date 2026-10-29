# Patchy: features you can build now

Each feature below can be built **on its own, in parallel**, without waiting for the core (buddy, drawing,
providers). Pick one, put your name next to it, and work on a branch. The core team wires finished pieces in.

Already working: tray app, dashboard tabs, AI answers through your own Claude Code / Codex / Grok login,
purple buddy cursor, screenshots, select-an-area questions, step-by-step drawing on screen, Ctrl+Space to
start/stop, follow-up questions (memory), and general action workflows (open sites, search any site, show a plan,
copy text) with an approval card.
Read [CLAUDE.md](CLAUDE.md) for the full picture and how to run the app (`npm install`, `npm run dev`).

## Ground rules

- **Branch per feature:** `feature/<short-name>`. Small commits, conventional messages (`feat: ...`, `fix: ...`).
- **Don't edit the core files** (others are changing them): `src/main/buddy.ts`, `lesson.ts`, `turn.ts`,
  `capture.ts`, `workflow.ts`, `src/main/providers/*`, `src/renderer/src/overlay/*`. (Feature 1 owns
  `src/main/actions/site-search.ts`.) If you need something from them,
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
| 1 | Site registry: better pre-filled search links | S | nothing | |
| 2 | Plan view (itineraries, checklists) | S | nothing | |
| 3 | Actions tab (history, reopen, approve) | M | nothing | |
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

Actions are general: the model returns `site_search` actions like `{ site: "swiggy", query: "biryani" }` or
`{ site: "google_flights", query: "Flights from Pune to Goa on 31 October 2026, returning 2 November" }`, and
Patchy turns them into URLs. A small built-in version exists in `src/main/actions/site-search.ts`; most travel
sites currently fall back to a Google search limited to that site. Make it better.

- **Edit:** `src/main/actions/site-search.ts` (pure functions, no Electron imports). Keep the exports:
  ```ts
  export const KNOWN_SITE_IDS: string[]          // shown to the model in the system prompt
  export function siteLabel(site?: string): string
  export function buildSiteSearchUrl(site: string | undefined, query: string): string
  ```
- **Goal:** for each site, open the real results page with as much pre-filled as possible. The query is natural
  language, so parse what you need (from/to cities, dates, guests) with simple patterns; fall back to the site's
  own search box or Google `site:` search when parsing fails. Priority sites: skyscanner, ixigo_trains, redbus,
  makemytrip, zomato, bookmyshow, plus anything you think people will ask for (myntra, bigbasket, zepto…).
- **Done when:** every site id opens the right page in a desktop browser (test by hand, note the date tested next
  to each builder), with a small table in your PR of example query → URL. Also check whether Swiggy/Zomato
  ordering works on desktop web or pushes to the phone app.

## 2. Plan view (itineraries, checklists, schedules)

`show_plan` actions carry a plan; a basic version renders in the Conversations tab (`PlanView` in
`src/renderer/src/dashboard/tabs/ConversationsTab.tsx`).

- **Create:** `src/renderer/src/dashboard/PlanCard.tsx` and swap it in for `PlanView`.
- **Contract (props):** `Plan` from `src/shared/actions.ts`:
  ```ts
  type Plan = { title: string; sections: { heading: string; items: string[] }[] }
  ```
- **Done when:** it looks great for a 3-day itinerary, a packing checklist (checkboxes, remembered while the
  app runs) and a weekly study plan; has a "Copy as text" button; handles 1 to 14 sections.

## 3. Actions tab

Every action is recorded as events (`kind: 'action'`) once per status change: `proposed` → `approved` → `done`
/ `failed`, or `rejected`. Approval itself already works on the floating "Patchy wants to" card.

- **Build:** replace the placeholder in `App.tsx` with `src/renderer/src/dashboard/tabs/ActionsTab.tsx`.
- **Data:** `useEvents()` filtered to `kind === 'action'`. `detail` has:
  ```ts
  { workflowId: string; request: string; actionId: string; type: ActionType; title: string;
    url?: string; query?: string; site?: string; plan?: Plan; text?: string; message?: string /* result */ }
  ```
  Group by `workflowId` (one card per request), show each action's latest status, newest first.
- **Also:** "Open again" for done URL actions (an `actions:reopen(url)` IPC at the end of the shared files that
  calls `shell.openExternal` for http(s) URLs only), and "Approve / Cancel" buttons for a workflow that's still
  `proposed` (use `window.patchy.respondToWorkflow`).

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
