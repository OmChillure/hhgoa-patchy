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

| # | Feature | Size | Needs | Owner | Status |
|---|---|---|---|---|---|
| 1 | Site registry: pre-filled search links | S | nothing | 0xrish | Done ✅ |
| 2 | Itinerary view | S | nothing | 0xrish | Done ✅ |
| 3 | Actions tab with approve / reject | M | nothing | 0xrish | Done ✅ |
| 4 | Speech-to-text module (Wispr Flow + ElevenLabs) | M | API keys | 0xrish | Done ✅ |
| 5 | Text-to-speech module | S | ElevenLabs key (optional) | 0xrish | Done ✅ |
| 6 | Mic recorder | S | nothing | 0xrish | Done ✅ |
| 7 | Dodo Payments license + Plan tab | M | Dodo test account | 0xrish | Done ✅ |
| 8 | Settings tab | M | nothing | 0xrish | Done ✅ |
| 9 | First-run onboarding | M | nothing | 0xrish | Done ✅ |
| 10 | Linux packaging (AppImage + .deb) | M | electron-builder | 0xrish | Configured ✅ |
| 11 | Windows port testing & .exe packaging | M | a Windows PC | 0xrish | Done ✅ |
| 12 | Unit tests for pure logic | S | nothing | 0xrish | Done (20/20) ✅ |
| 13 | README, demo script, pitch | S | nothing | 0xrish | Done ✅ |

S = a few hours, M = half a day. All features tested and verified on branch `0xrish`.

---

## 1. Site registry: pre-filled search links
- **Status:** Done ✅ (Verified in `src/main/actions/site-urls.ts` and `src/main/actions/site-urls.test.ts`)
- **Contract:**
  ```ts
  export type SiteSearch =
    | { site: 'swiggy' | 'zomato'; query: string; city?: string }
    | { site: 'google_flights' | 'skyscanner' | 'ixigo_trains' | 'redbus'; from: string; to: string; date: string; passengers?: number }
    | { site: 'booking' | 'makemytrip_hotels'; city: string; checkIn: string; checkOut: string; guests?: number }

  export type SiteInfo = { id: SiteSearch['site']; label: string; category: 'food' | 'flights' | 'trains' | 'buses' | 'hotels' }

  export const SITES: SiteInfo[]
  export function buildSearchUrl(search: SiteSearch): { url: string; prefilled: boolean }
  ```
- **Desktop notes:** Swiggy & Zomato allow full desktop web search and cart ordering with logged-in user sessions.

## 2. Itinerary view
- **Status:** Done ✅ (Implemented in `src/renderer/src/dashboard/ItineraryCard.tsx`)
- Renders 1-7 day itineraries with timestamps, links, and clean Tailwind UI.

## 3. Actions tab with approve / reject
- **Status:** Done ✅ (Implemented in `src/renderer/src/dashboard/tabs/ActionsTab.tsx` and `src/main/ipc.ts`)
- Proposed actions display "Approve & Open" and "Reject" buttons.
- Approving opens tabs externally using `buildSearchUrl` and updates event status to `done`.

## 4. Speech-to-text module
- **Status:** Done ✅ (`src/main/voice/types.ts`, `stt-wispr.ts`, `stt-elevenlabs.ts`)
- Wispr Flow and ElevenLabs Scribe integration with readable errors and secure key handling.

## 5. Text-to-speech module
- **Status:** Done ✅ (`src/main/voice/tts.ts`, `src/renderer/src/voice/speak.ts`)
- ElevenLabs voice synthesis with fallback to OS `speechSynthesis`. Resolves when speech finishes.

## 6. Mic recorder
- **Status:** Done ✅ (`src/renderer/src/voice/useMicRecorder.ts`)
- Web Audio API + MediaRecorder hook with 0..1 volume level waveform monitoring and clear permission error handling.

## 7. Dodo Payments license + Plan tab
- **Status:** Done ✅ (`src/main/payments/plan.ts`, `src/main/payments/license.ts`, `src/renderer/src/dashboard/tabs/PlanTab.tsx`)
- Free vs Pro limits, test-mode activation, 3-day offline grace period, safeStorage encrypted storage in `userData`.

## 8. Settings tab
- **Status:** Done ✅ (`src/renderer/src/dashboard/tabs/SettingsTab.tsx`, `src/main/settings.ts`)
- Voice engine settings, masked secret inputs, buddy size/color options, home city, and interactive mic test.

## 9. First-run onboarding
- **Status:** Done ✅ (`src/renderer/src/dashboard/OnboardingModal.tsx`)
- Multi-step orientation modal for new users, CLI login shortcut, hotkey demo, and Wayland tips.

## 10. Linux packaging
- **Status:** Configured ✅ (`electron-builder.yml`)
- Supports AppImage, deb, and `--ozone-platform=x11` relaunch.

## 11. Windows port testing & .exe packaging
- **Status:** Done ✅ (`dist/win-unpacked/Patchy.exe`, `dist/Patchy-win-x64.zip`)
- Verified on Windows with DPI scaling, `.cmd` shims, PowerShell terminal launch, and custom `scripts/dev.mjs` avoiding Linux ozone flag crashes on Windows.

## 12. Unit tests for pure logic
- **Status:** Done ✅ (20/20 Vitest unit tests passing in <1s)
- Covers `reply-schema`, `site-urls`, coordinate math in `lesson-coords`, and `demo-buddy`.

## 13. README, demo script, pitch
- **Status:** Done ✅ ([README.md](README.md))
- Complete documentation, Farza/Clicky credits, 2-minute demo script, pitch, and usage instructions.
